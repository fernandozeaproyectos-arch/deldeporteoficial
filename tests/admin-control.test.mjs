import test from "node:test";
import assert from "node:assert/strict";
import { editorialDayStart, countOrNull, publicationRanking, formatCount } from "../src/lib/admin-control.ts";

test("editorial day follows Mexico City midnight", () => {
  assert.equal(editorialDayStart(new Date("2026-12-20T05:59:59Z")), "2026-12-19T06:00:00.000Z");
  assert.equal(editorialDayStart(new Date("2026-12-20T06:00:00Z")), "2026-12-20T06:00:00.000Z");
  assert.equal(editorialDayStart(new Date("2026-07-01T06:00:00Z")), "2026-07-01T06:00:00.000Z");
});
test("failed or missing counts never become zero", () => {
  assert.equal(countOrNull({count:0,error:null}),0);
  assert.equal(countOrNull({count:17,error:null}),17);
  assert.equal(countOrNull({count:0,error:{message:"failed"}}),null);
  assert.equal(countOrNull({count:null,error:null}),null);
  assert.equal(formatCount(null),"—");
  assert.equal(formatCount(0),"0");
});
test("rank uses explicit attribution first; falls back to account, counts once", () => {
  const people=[{slug:"a",name:"Ana",account:"1"},{slug:"b",name:"Bruno",account:"2"},{slug:"c",name:"Carla",account:null}];
  const articles=[
    {author_id:"1",bureau_stories:{bureau:"b"}},
    {author_id:"1",bureau_stories:null},
    {author_id:"2",bureau_stories:[{bureau:"b"}]},
    {author_id:null,bureau_stories:{bureau:"b"}},
    {author_id:"1",bureau_stories:{bureau:null}},
    {author_id:"unknown",bureau_stories:null},
  ];
  assert.deepEqual(publicationRanking(people,articles),[
    {slug:"b",name:"Bruno",published:3},{slug:"a",name:"Ana",published:2}
  ]);
});
test("empty production has no fabricated ranking", () => {
  assert.deepEqual(publicationRanking([{slug:"a",name:"Ana",account:"1"}],[]),[]);
});
