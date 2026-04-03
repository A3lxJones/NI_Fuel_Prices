import { mkdir, writeFile } from "node:fs/promises";

const OVERPASS_ENDPOINTS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
  "https://lz4.overpass-api.de/api/interpreter",
];

const QUERY = `
[out:json][timeout:120];
area["name"="Northern Ireland"]["boundary"="administrative"]["admin_level"="4"]->.searchArea;
(
  node["amenity"="fuel"](area.searchArea);
  way["amenity"="fuel"](area.searchArea);
  relation["amenity"="fuel"](area.searchArea);
);
out center tags;
`;

const BBOX_FALLBACK_QUERY = `
[out:json][timeout:120];
(
  node["amenity"="fuel"](53.9,-8.4,55.4,-5.2);
  way["amenity"="fuel"](53.9,-8.4,55.4,-5.2);
  relation["amenity"="fuel"](53.9,-8.4,55.4,-5.2);
);
out center tags;
`;

function mapElementToStation(element) {
  const lat = Number(element.lat ?? element.center?.lat);
  const lng = Number(element.lon ?? element.center?.lon);

  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return null;
  }

  const tags = element.tags ?? {};

  return {
    id: `osm-${element.type}-${element.id}`,
    name: tags.name ?? tags.brand ?? "Fuel Station",
    town:
      tags["addr:city"] ??
      tags["addr:town"] ??
      tags["addr:village"] ??
      tags["is_in:city"] ??
      "Northern Ireland",
    lat,
    lng,
    petrol: null,
    diesel: null,
    source: "OSM (no live price)",
  };
}

async function fetchOverpassPayload(endpoint, query) {
  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "content-type": "application/x-www-form-urlencoded;charset=UTF-8",
    },
    body: `data=${encodeURIComponent(query)}`,
  });

  if (!response.ok) {
    throw new Error(`Overpass endpoint ${endpoint} returned ${response.status}`);
  }

  return response.json();
}

async function fetchNIStationsFromOSM() {
  let payload = null;
  let lastError = null;

  async function runQueryWithFallbackEndpoints(query) {
    for (const endpoint of OVERPASS_ENDPOINTS) {
      for (let attempt = 1; attempt <= 3; attempt += 1) {
        try {
          return await fetchOverpassPayload(endpoint, query);
        } catch (error) {
          lastError = error;
          await new Promise((resolve) => setTimeout(resolve, 500 * attempt));
        }
      }
    }

    return null;
  }

  payload = await runQueryWithFallbackEndpoints(QUERY);

  if (!payload) {
    throw lastError ?? new Error("Overpass request failed.");
  }

  let elements = Array.isArray(payload?.elements) ? payload.elements : [];

  if (!elements.length) {
    const bboxPayload = await runQueryWithFallbackEndpoints(BBOX_FALLBACK_QUERY);
    elements = Array.isArray(bboxPayload?.elements) ? bboxPayload.elements : [];
  }

  const mapped = elements.map(mapElementToStation).filter(Boolean);

  const deduped = [];
  const seen = new Set();

  for (const station of mapped) {
    const key = `${station.name.toLowerCase()}|${station.lat.toFixed(5)}|${station.lng.toFixed(5)}`;
    if (!seen.has(key)) {
      seen.add(key);
      deduped.push(station);
    }
  }

  deduped.sort((a, b) => `${a.town} ${a.name}`.localeCompare(`${b.town} ${b.name}`, "en-GB"));
  return deduped;
}

async function main() {
  const stations = await fetchNIStationsFromOSM();

  if (!stations.length) {
    throw new Error("No NI stations returned from OSM Overpass query.");
  }

  const snapshot = {
    generatedAt: new Date().toISOString(),
    stationCount: stations.length,
    stations,
  };

  await mkdir("./data", { recursive: true });
  await writeFile("./data/all-ni-stations.json", `${JSON.stringify(snapshot, null, 2)}\n`, "utf8");

  console.log(`Saved ${snapshot.stationCount} NI stations to data/all-ni-stations.json`);
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
