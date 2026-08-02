import test from "node:test";
import assert from "node:assert/strict";
import { AED_LOCATIONS, distanceKm, sortByDistance } from "./aedData.js";

test("every AED location has safe access metadata and coordinates", () => {
  assert.ok(AED_LOCATIONS.length >= 20);
  for (const location of AED_LOCATIONS) {
    assert.ok(["24h", "limited", "unknown"].includes(location.access));
    assert.ok(Number.isFinite(location.lat));
    assert.ok(Number.isFinite(location.lng));
    assert.ok(location.placementJa.length > 0);
    assert.ok(location.source.length > 0);
  }
});

test("distance and nearest sorting work", () => {
  assert.equal(distanceKm({ lat: 34, lng: 135 }, { lat: 34, lng: 135 }), 0);
  const ordered = sortByDistance(AED_LOCATIONS, { lat: 34.816, lng: 135.569 });
  assert.match(ordered[0].id, /ibaraki|onikuru/);
});
