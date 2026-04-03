import test from "node:test";
import assert from "node:assert/strict";

import { mapRetailerPayloadToStations } from "../src/live-fuel.js";

test("mapRetailerPayloadToStations keeps NI BT stations with valid petrol/diesel", () => {
  const payload = {
    stations: [
      {
        site_id: "a1",
        brand: "Asda",
        address: "Main St, Bangor",
        postcode: "BT20 4SD",
        location: { latitude: 54.66, longitude: -5.67 },
        prices: { E10: 149.7, B7: 180.7 },
      },
      {
        site_id: "a2",
        brand: "Asda",
        address: "Main St, Dublin",
        postcode: "D02 XY12",
        location: { latitude: 53.34, longitude: -6.26 },
        prices: { E10: 149.7, B7: 180.7 },
      },
      {
        site_id: "a3",
        brand: "Asda",
        address: "Main St, Omagh",
        postcode: "BT78 1QZ",
        location: { latitude: 54.59, longitude: -7.31 },
        prices: { E10: 10, B7: 999.9 },
      },
    ],
  };

  const mapped = mapRetailerPayloadToStations(payload, "Asda");

  assert.equal(mapped.length, 1);
  assert.equal(mapped[0].town, "Bangor");
  assert.equal(mapped[0].petrol, 149.7);
  assert.equal(mapped[0].diesel, 180.7);
});

test("mapRetailerPayloadToStations keeps NI station with only one valid fuel price", () => {
  const payload = {
    stations: [
      {
        site_id: "single-fuel",
        brand: "Retailer",
        address: "High Street, Belfast",
        postcode: "BT1 5GS",
        location: { latitude: 54.6, longitude: -5.93 },
        prices: { E10: 151.9, B7: 999.9 },
      },
    ],
  };

  const mapped = mapRetailerPayloadToStations(payload, "Retailer");

  assert.equal(mapped.length, 1);
  assert.equal(mapped[0].petrol, 151.9);
  assert.equal(mapped[0].diesel, null);
});
