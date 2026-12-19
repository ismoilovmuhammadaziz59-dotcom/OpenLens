import assert from "node:assert/strict";
import {existsSync,readFileSync} from "node:fs";
import {coverageSummary,disclosureYear,officialReportLink} from "../web/coverage-data.js";

// The public frontend repository intentionally does not ship the snapshot.
const snapshot=new URL("../data/diversity.json",import.meta.url);
if(existsSync(snapshot)){
  const data=JSON.parse(readFileSync(snapshot));
  const actual=coverageSummary(data.records);
  assert.equal(actual.total,1837);
  assert.equal(actual.groups.length,7);
  assert.deepEqual(actual.totals,{"2024":227,"2025":477,"2026":1133});
  assert.equal(actual.unknown,0);
  assert.equal(actual.groups.find(x=>x.agency==="SQB").counts["2026"],533);
  assert.equal(actual.groups.find(x=>x.agency==="Uzavtosanoat").kinds.summary,10);
  assert.equal(actual.groups.reduce((s,g)=>s+g.total,0),actual.total);
  assert.equal(Object.values(actual.totals).reduce((s,n)=>s+n,0),actual.total);
  assert.ok(data.sources.every(r=>officialReportLink(r.source)));
}
const mixed=coverageSummary([
  {agency:"A",period:"2024 disclosure",kind:"line"},
  {agency:"A",period:"2025 Q2",contractDate:"2026-01-21",kind:"lot"},
  {agency:"B",kind:"newType"},
]);
assert.deepEqual(mixed.columns,["2024","2026",""]);
assert.equal(mixed.groups[0].total,2);
assert.equal(mixed.groups[1].kinds.other,1);
assert.equal(mixed.unknown,1);
assert.deepEqual(mixed.totals,{"2024":1,"2026":1,"":1});
assert.equal(disclosureYear({period:"not stated"}),"");
assert.equal(coverageSummary([]).total,0);
assert.equal(officialReportLink("http://example.test/"),null);
assert.equal(officialReportLink("https://example.test/help"),"https://example.test/help");
console.log("PASS institutional counts, category mix, missing periods, safe official source links");
