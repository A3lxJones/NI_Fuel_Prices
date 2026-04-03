import test from "node:test";
import assert from "node:assert/strict";

import {
  findNearbyStationsAdaptive,
  findNearbyStations,
  getPriceExtremes,
  haversineMiles,
  normalizePostcode,
  postcodeToCoords,
} from "../src/fuel-utils.js";
import { STATIONS } from "../src/stations.js";

test("normalizePostcode standardizes casing and spacing", () => {
  assert.equal(normalizePostcode(" bt7   1nn "), "BT7 1NN");
});

test("postcodeToCoords resolves known BT district", () => {
  const coords = postcodeToCoords("BT7 2AB");
  assert.ok(coords);
  assert.equal(typeof coords.lat, "number");
  assert.equal(typeof coords.lng, "number");
});

test("postcodeToCoords resolves BT42 district", () => {
  const coords = postcodeToCoords("BT42 2SA");
  assert.ok(coords);
  assert.equal(typeof coords.lat, "number");
  assert.equal(typeof coords.lng, "number");
});

test("haversineMiles returns 0 for same coordinates", () => {
  assert.equal(haversineMiles(54.6, -5.9, 54.6, -5.9), 0);
});

test("findNearbyStations returns sorted nearby results", () => {
  const { error, matches } = findNearbyStations("BT7 1NN", STATIONS, 35);

  assert.equal(error, null);
  assert.ok(matches.length > 0);

  for (let i = 1; i < matches.length; i += 1) {
    assert.ok(matches[i - 1].distanceMiles <= matches[i].distanceMiles);
  }
});

test("findNearbyStations rejects invalid postcode", () => {
  const result = findNearbyStations("D02 XY12", STATIONS, 20);
  assert.ok(result.error);
  assert.equal(result.matches.length, 0);
});

test("findNearbyStationsAdaptive uses 5 miles when stations are found", () => {
  const sampleStations = [
    {
      id: "five-mile-station",
      name: "Five Mile Fuel",
      town: "Near BT42",
      lat: 54.84,
      lng: -6.27,
      petrol: 149.0,
      diesel: 179.0,
    },
  ];

  const result = findNearbyStationsAdaptive("BT42 2SA", sampleStations, [5, 10]);
  assert.equal(result.error, null);
  assert.equal(result.usedRadiusMiles, 5);
  assert.ok(result.matches.length > 0);
});

test("findNearbyStationsAdaptive falls back to 10 miles when 5 has no stations", () => {
  const sampleStations = [
    {
      id: "ten-mile-station",
      name: "Ten Mile Fuel",
      town: "Near BT42",
      lat: 54.732,
      lng: -6.206,
      petrol: 150.0,
      diesel: 180.0,
    },
  ];

  const result = findNearbyStationsAdaptive("BT42 2SA", sampleStations, [5, 10]);
  assert.equal(result.error, null);
  assert.equal(result.usedRadiusMiles, 10);
  assert.equal(result.matches.length, 1);
});

test("getPriceExtremes returns cheapest and priciest stations", () => {
  const sample = [
    { name: "A", petrol: 142.0, diesel: 147.0 },
    { name: "B", petrol: 139.0, diesel: 145.0 },
    { name: "C", petrol: 146.0, diesel: 149.0 },
  ];

  const petrol = getPriceExtremes(sample, "petrol");
  assert.equal(petrol.cheapest.name, "B");
  assert.equal(petrol.priciest.name, "C");
});
