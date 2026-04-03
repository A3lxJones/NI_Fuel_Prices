import { haversineMiles } from "./fuel-utils.js";

const MATCH_DISTANCE_MILES = 0.2;

const UPPERCASE_TOKENS = new Set(["bp", "uk", "ni", "mfg", "sgn", "jet", "esso", "texaco"]);

function toDisplayToken(token) {
  if (!token) {
    return token;
  }

  const lettersOnly = token.replace(/[^a-zA-Z]/g, "");
  if (lettersOnly && UPPERCASE_TOKENS.has(lettersOnly.toLowerCase())) {
    return token.toUpperCase();
  }

  const lower = token.toLowerCase();
  return lower.replace(/(^|-)([a-z])/g, (_, prefix, letter) => `${prefix}${letter.toUpperCase()}`);
}

export function normalizeStationName(name) {
  if (typeof name !== "string") {
    return "";
  }

  const cleaned = name.trim().replace(/\s+/g, " ");
  if (!cleaned) {
    return "";
  }

  const deDuplicatedTokens = [];

  for (const token of cleaned.split(" ")) {
    const normalizedToken = toDisplayToken(token);
    const previousToken = deDuplicatedTokens.at(-1);

    if (previousToken && previousToken.toLowerCase() === normalizedToken.toLowerCase()) {
      continue;
    }

    deDuplicatedTokens.push(normalizedToken);
  }

  return deDuplicatedTokens.join(" ");
}

function normalizeStationRecord(station) {
  return {
    ...station,
    name: normalizeStationName(station.name),
  };
}

export function mergeCatalogWithLive(catalogStations, liveStations) {
  const merged = catalogStations.map((station) =>
    normalizeStationRecord({
      ...station,
      petrol: Number.isFinite(station.petrol) ? station.petrol : null,
      diesel: Number.isFinite(station.diesel) ? station.diesel : null,
    }),
  );

  const usedLiveIndexes = new Set();

  for (const station of merged) {
    let bestLiveIndex = -1;
    let bestDistance = Number.POSITIVE_INFINITY;

    for (let i = 0; i < liveStations.length; i += 1) {
      if (usedLiveIndexes.has(i)) {
        continue;
      }

      const live = liveStations[i];
      const distance = haversineMiles(station.lat, station.lng, live.lat, live.lng);

      if (distance < bestDistance && distance <= MATCH_DISTANCE_MILES) {
        bestDistance = distance;
        bestLiveIndex = i;
      }
    }

    if (bestLiveIndex >= 0) {
      const live = liveStations[bestLiveIndex];
      usedLiveIndexes.add(bestLiveIndex);

      station.petrol = Number.isFinite(live.petrol) ? live.petrol : station.petrol;
      station.diesel = Number.isFinite(live.diesel) ? live.diesel : station.diesel;
      station.source = live.source ?? station.source;
      station.name = live.name ?? station.name;
      station.town = live.town ?? station.town;
      station.name = normalizeStationName(station.name);
    }
  }

  const unmatchedLive = liveStations
    .filter((_, index) => !usedLiveIndexes.has(index))
    .map((station) =>
      normalizeStationRecord({
        ...station,
        petrol: Number.isFinite(station.petrol) ? station.petrol : null,
        diesel: Number.isFinite(station.diesel) ? station.diesel : null,
      }),
    );

  return [...merged, ...unmatchedLive];
}
