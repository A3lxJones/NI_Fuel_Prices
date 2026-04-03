import { haversineMiles } from "./fuel-utils.js";

const NEAREST_SAMPLE_SIZE = 5;
const MAX_NEARBY_MILES = 25;

function median(values) {
  if (!values.length) {
    return null;
  }

  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);

  if (sorted.length % 2 === 1) {
    return sorted[mid];
  }

  return (sorted[mid - 1] + sorted[mid]) / 2;
}

function weightedAverageByDistance(target, candidates, fuelType) {
  const withDistance = candidates
    .map((station) => ({
      station,
      distance: haversineMiles(target.lat, target.lng, station.lat, station.lng),
    }))
    .sort((a, b) => a.distance - b.distance)
    .slice(0, NEAREST_SAMPLE_SIZE);

  if (!withDistance.length || withDistance[0].distance > MAX_NEARBY_MILES) {
    return null;
  }

  let weightedTotal = 0;
  let weightSum = 0;

  for (const item of withDistance) {
    const weight = 1 / Math.max(item.distance, 0.1);
    weightedTotal += item.station[fuelType] * weight;
    weightSum += weight;
  }

  if (weightSum === 0) {
    return null;
  }

  return weightedTotal / weightSum;
}

function round1dp(value) {
  return Math.round(value * 10) / 10;
}

export function applyEstimatedPrices(nearbyStations, allStations) {
  const petrolSources = allStations.filter((station) => Number.isFinite(station.petrol));
  const dieselSources = allStations.filter((station) => Number.isFinite(station.diesel));

  const globalPetrolMedian = median(petrolSources.map((station) => station.petrol));
  const globalDieselMedian = median(dieselSources.map((station) => station.diesel));

  let estimatedCount = 0;

  const stations = nearbyStations.map((station) => {
    const next = {
      ...station,
      petrolEstimated: false,
      dieselEstimated: false,
    };

    if (!Number.isFinite(next.petrol) && globalPetrolMedian !== null) {
      const nearbyEstimate = weightedAverageByDistance(next, petrolSources, "petrol");
      next.petrol = round1dp(nearbyEstimate ?? globalPetrolMedian);
      next.petrolEstimated = true;
      estimatedCount += 1;
    }

    if (!Number.isFinite(next.diesel) && globalDieselMedian !== null) {
      const nearbyEstimate = weightedAverageByDistance(next, dieselSources, "diesel");
      next.diesel = round1dp(nearbyEstimate ?? globalDieselMedian);
      next.dieselEstimated = true;
      estimatedCount += 1;
    }

    return next;
  });

  return { stations, estimatedCount };
}
