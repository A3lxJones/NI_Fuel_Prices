import { mkdir, writeFile } from "node:fs/promises";
import { RETAILER_FEEDS, mapRetailerPayloadToStations } from "../src/live-fuel.js";

async function fetchFeedStations(feed) {
  const response = await fetch(feed.url, { cache: "no-store" });
  if (!response.ok) {
    throw new Error(`${feed.name} feed returned ${response.status}`);
  }

  const payload = await response.json();
  return mapRetailerPayloadToStations(payload, feed.name);
}

async function buildSnapshot() {
  const settled = await Promise.allSettled(RETAILER_FEEDS.map((feed) => fetchFeedStations(feed)));

  const stations = settled
    .filter((result) => result.status === "fulfilled")
    .flatMap((result) => result.value);

  if (!stations.length) {
    throw new Error("Could not fetch any live NI stations from configured feeds.");
  }

  stations.sort((a, b) => `${a.town} ${a.name}`.localeCompare(`${b.town} ${b.name}`, "en-GB"));

  return {
    generatedAt: new Date().toISOString(),
    stationCount: stations.length,
    stations,
  };
}

async function main() {
  const snapshot = await buildSnapshot();

  await mkdir("./data", { recursive: true });
  await writeFile("./data/live-stations.json", `${JSON.stringify(snapshot, null, 2)}\n`, "utf8");

  console.log(`Saved ${snapshot.stationCount} live NI station prices to data/live-stations.json`);
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
