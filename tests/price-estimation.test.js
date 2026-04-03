import test from "node:test";
import assert from "node:assert/strict";

import { applyEstimatedPrices } from "../src/price-estimation.js";

test("applyEstimatedPrices fills missing fuel values and marks estimated flags", () => {
  const allStations = [
    { lat: 54.6, lng: -5.9, petrol: 150.0, diesel: 180.0 },
    { lat: 54.62, lng: -5.88, petrol: 152.0, diesel: 182.0 },
  ];

  const nearby = [
    { id: "a", lat: 54.61, lng: -5.89, petrol: null, diesel: null },
  ];

  const result = applyEstimatedPrices(nearby, allStations);

  assert.equal(result.stations.length, 1);
  assert.equal(result.stations[0].petrolEstimated, true);
  assert.equal(result.stations[0].dieselEstimated, true);
  assert.ok(Number.isFinite(result.stations[0].petrol));
  assert.ok(Number.isFinite(result.stations[0].diesel));
  assert.ok(result.estimatedCount >= 2);
});

test("applyEstimatedPrices falls back to global median when nearest priced stations are too far", () => {
  const allStations = [
    { lat: 55.0, lng: -6.0, petrol: 150.0, diesel: 180.0 },
    { lat: 55.1, lng: -6.1, petrol: 152.0, diesel: 182.0 },
  ];

  const nearby = [
    { id: "far", lat: 54.0, lng: -8.0, petrol: null, diesel: null },
  ];

  const result = applyEstimatedPrices(nearby, allStations);

  assert.equal(result.stations[0].petrol, 151.0);
  assert.equal(result.stations[0].diesel, 181.0);
});
