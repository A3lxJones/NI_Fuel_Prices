import { POSTCODE_CENTROIDS } from "./postcode-centroids.js";

const EARTH_RADIUS_MILES = 3958.8;

export function normalizePostcode(postcode) {
  if (!postcode || typeof postcode !== "string") {
    return "";
  }

  return postcode.trim().replace(/\s+/g, " ").toUpperCase();
}

export function postcodeToCoords(postcode, centroidLookup = POSTCODE_CENTROIDS) {
  const normalized = normalizePostcode(postcode);
  const outwardCode = normalized.split(" ")[0];

  const districtMatch = outwardCode.match(/^(BT\d{1,2})/i);
  if (!districtMatch) {
    return null;
  }

  const district = districtMatch[1].toUpperCase();
  return centroidLookup[district] ?? null;
}

function toRadians(value) {
  return (value * Math.PI) / 180;
}

export function haversineMiles(lat1, lon1, lat2, lon2) {
  const dLat = toRadians(lat2 - lat1);
  const dLon = toRadians(lon2 - lon1);

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) * Math.sin(dLon / 2) ** 2;

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_MILES * c;
}

export function findNearbyStations(postcode, stations, maxDistanceMiles = 20) {
  const postcodeCoords = postcodeToCoords(postcode);

  if (!postcodeCoords) {
    return {
      error: "Please enter a valid Northern Ireland postcode (for example: BT7 1NN).",
      matches: [],
    };
  }

  const matches = stations
    .map((station) => ({
      ...station,
      distanceMiles: haversineMiles(postcodeCoords.lat, postcodeCoords.lng, station.lat, station.lng),
    }))
    .filter((station) => station.distanceMiles <= maxDistanceMiles)
    .sort((a, b) => a.distanceMiles - b.distanceMiles);

  return { error: null, matches };
}

export function findNearbyStationsAdaptive(postcode, stations, distanceStepsMiles = [5, 10]) {
  const [firstDistance = 5, fallbackDistance = 10] = distanceStepsMiles;

  const firstPass = findNearbyStations(postcode, stations, firstDistance);
  if (firstPass.error) {
    return { ...firstPass, usedRadiusMiles: firstDistance };
  }

  if (firstPass.matches.length > 0 || fallbackDistance <= firstDistance) {
    return { ...firstPass, usedRadiusMiles: firstDistance };
  }

  const fallbackPass = findNearbyStations(postcode, stations, fallbackDistance);
  return { ...fallbackPass, usedRadiusMiles: fallbackDistance };
}

export function getPriceExtremes(stations, fuelType) {
  if (!stations.length) {
    return { cheapest: null, priciest: null };
  }

  const filtered = stations.filter((station) => Number.isFinite(station[fuelType]));
  if (!filtered.length) {
    return { cheapest: null, priciest: null };
  }

  let cheapest = filtered[0];
  let priciest = filtered[0];

  for (const station of filtered) {
    if (station[fuelType] < cheapest[fuelType]) {
      cheapest = station;
    }
    if (station[fuelType] > priciest[fuelType]) {
      priciest = station;
    }
  }

  return { cheapest, priciest };
}
