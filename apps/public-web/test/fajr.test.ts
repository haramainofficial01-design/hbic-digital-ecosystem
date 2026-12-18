import {test} from "node:test";
import assert from "node:assert/strict";
import {saturday,parseFamily} from "../lib/fajr";
test("Calgary Saturday rollover at noon in winter and summer",()=>{
 for(const [time,day] of [["2026-12-17T18:00Z","2026-12-19"],["2026-12-19T18:59Z","2026-12-19"],["2026-12-19T19:00Z","2026-12-26"],["2027-07-03T18:00Z","2027-07-10"]])assert.equal(saturday(new Date(time)),day);
});
test("Sibling names, ages and duplicate prevention",()=>{
 const form={phone:"+1 (403) 555-0111",email:"Test@example.org",children:[{name:"Anne-Marie",age:"7"},{name:"سالم",age:"9"}]};
 assert.equal(parseFamily(form)?.children.length,2);
 assert.equal(parseFamily(form)?.phone,"4035550111");
 for(const bad of [{phone:""},{email:"a"},{children:[]},{children:[{name:"A",age:""}]},{children:[form.children[0],{name:" anne-marie ",age:"7"}]}])assert.equal(parseFamily({...form,...bad}),undefined);
});
