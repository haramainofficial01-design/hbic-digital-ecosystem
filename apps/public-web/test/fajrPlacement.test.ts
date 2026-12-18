import { test } from "node:test";
import assert from "node:assert/strict";
import { featureFajrBreakfast } from "@hbic/shared";
test("Calgary Thursday 6pm through Saturday noon during winter program",()=>{
  for(const [start,end] of [["2026-12-18T00:00Z","2026-12-19T18:00Z"],["2027-02-05T00:00Z","2027-02-06T18:00Z"]]){
    assert.equal(featureFajrBreakfast(new Date(Date.parse(start)-1)),false);
    assert.equal(featureFajrBreakfast(new Date(start)),true);
    assert.equal(featureFajrBreakfast(new Date(Date.parse(end)-1)),true);
    assert.equal(featureFajrBreakfast(new Date(end)),false);
  }
});
import {createWidgetPrayerSnapshot,defaultContent} from "@hbic/shared";
import {fajrNight} from "../lib/tvDisplay";
import {mark,totals,validDay} from "../lib/fajrTracker";
test("TV switches exactly at Maghrib and sunrise, then stops after the final Saturday",()=>{
 for(const date of ["2026-12-18","2026-12-19","2027-02-05","2027-02-06","2027-02-12","2027-02-13"]){
 const snap=createWidgetPrayerSnapshot(defaultContent,new Date(date+"T16:00Z"));
 const fri=new Date(date).getUTCDay()===5;
 const t=Date.parse(snap.prayers.find(p=>p.key===(fri?"maghrib":"sunrise"))!.adhanDate);
 assert.equal(fajrNight(snap,new Date(t-1)),date<="2027-02-06"&&!fri);
 assert.equal(fajrNight(snap,new Date(t)),date<="2027-02-06"&&fri);
 }
 assert.equal(featureFajrBreakfast(new Date("2027-02-12T14:00Z")),false)
});
test("parent changes are idempotent and award weeks exclude future or invalid dates",()=>{
 const d="2026-12-19";
 assert.equal(mark(mark(0,0,true),0,true),1);
 assert.deepEqual(totals({[d]:31,"2026-12-26":1},d,"2026-12-25"),{total:5,fajr:1});
 assert.equal(mark(31,0,false),30);
 assert.throws(()=>mark(1,5,true));
 for(const bad of ["2026-12-18","2026-12-32","2027-02-07"])assert.equal(validDay(bad,"2027-02-08"),false);
 assert.equal(validDay("2026-12-20",d),false)
});
