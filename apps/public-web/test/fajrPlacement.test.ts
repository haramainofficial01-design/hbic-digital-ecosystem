import { test } from "node:test";
import assert from "node:assert/strict";
import { featureFajrBreakfast } from "@hbic/shared";
test("Calgary Thursday 6pm through Saturday noon including daylight saving",()=>{
  for(const [start,end] of [["2026-12-18T00:00Z","2026-12-19T18:00Z"],["2027-06-18T00:00Z","2027-06-19T18:00Z"]]){
    assert.equal(featureFajrBreakfast(new Date(Date.parse(start)-1)),false);
    assert.equal(featureFajrBreakfast(new Date(start)),true);
    assert.equal(featureFajrBreakfast(new Date(Date.parse(end)-1)),true);
    assert.equal(featureFajrBreakfast(new Date(end)),false);
  }
});
