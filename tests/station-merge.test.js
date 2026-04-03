import test from "node:test";
import assert from "node:assert/strict";

import { mergeCatalogWithLive, normalizeStationName } from "../src/station-merge.js";

test("mergeCatalogWithLive overlays live prices onto nearby catalog station", () => {
  const catalog = [
    {
      id: "osm-1",
      name: "Fuel Station",
      town: "Antrim",
      lat: 54.72,
      lng: -6.21,
      petrol: null,
      diesel: null,
      source: "OSM (no live price)",
    },
  ];

  const live = [
    {
      id: "live-1",
      name: "Tesco Antrim",
      town: "Antrim",
      lat: 54.7204,
      lng: -6.2104,
      petrol: 149.9,
      diesel: 178.9,
      source: "Tesco",
    },
  ];

  const merged = mergeCatalogWithLive(catalog, live);

  assert.equal(merged.length, 1);
  assert.equal(merged[0].source, "Tesco");
  assert.equal(merged[0].petrol, 149.9);
  assert.equal(merged[0].diesel, 178.9);
});

test("mergeCatalogWithLive keeps unmatched catalog and appends unmatched live", () => {
  const catalog = [
    {
      id: "osm-a",
      name: "OSM A",
      town: "Belfast",
      lat: 54.6,
      lng: -5.9,
      petrol: null,
      diesel: null,
      source: "OSM (no live price)",
    },
  ];

  const live = [
    {
      id: "live-far",
      name: "Live Far",
      town: "Derry",
      lat: 55.0,
      lng: -7.3,
      petrol: 151.9,
      diesel: 181.9,
      source: "Asda",
    },
  ];

  const merged = mergeCatalogWithLive(catalog, live);

  assert.equal(merged.length, 2);
  assert.equal(merged[0].source, "OSM (no live price)");
  assert.equal(merged[1].source, "Asda");
});

test("normalizeStationName removes repeated words and fixes capitalization", () => {
  assert.equal(normalizeStationName("TESCO Tesco"), "Tesco");
  assert.equal(normalizeStationName("Sainsbury's Sainsbury's"), "Sainsbury's");
  assert.equal(normalizeStationName("bp BP larne"), "BP Larne");
});

test("mergeCatalogWithLive normalizes live station names", () => {
  const catalog = [
    {
      id: "osm-2",
      name: "Fuel Station",
      town: "Larne",
      lat: 54.861,
      lng: -6.272,
      petrol: null,
      diesel: null,
      source: "OSM (no live price)",
    },
  ];

  const live = [
    {
      id: "live-2",
      name: "TESCO Tesco",
      town: "Larne",
      lat: 54.8611,
      lng: -6.2719,
      petrol: 149.9,
      diesel: 179.9,
      source: "Tesco",
    },
  ];

  const merged = mergeCatalogWithLive(catalog, live);

  assert.equal(merged[0].name, "Tesco");
});
