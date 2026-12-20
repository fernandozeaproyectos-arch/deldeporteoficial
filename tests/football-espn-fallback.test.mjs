import assert from "node:assert/strict";
import { test } from "node:test";
import { reconcileEspnFixtures } from "../src/lib/football-espn-fallback.ts";
const kickoff = "2026-12-20T16:30:00Z", observed = Date.parse("2026-12-20T16:52:00Z");
const fixture = {fixture_id: 1557517, league_id: 39, kickoff_at:kickoff, home_team_name:"Arsenal", away_team_name:"Manchester United", status_short:"NS", elapsed:null, updated_at:"2026-12-20T14:20:00Z"};
function event({home="Arsenal", away="Manchester United", date=kickoff, type="STATUS_FIRST_HALF", state="in", completed=false, homeScore="1", awayScore="0", clock="22'"}={}) {
 return {competitions:[{date, competitors:[{homeAway:"home",team:{displayName:home},score:homeScore},{homeAway:"away",team:{displayName:away},score:awayScore}], status:{displayClock:clock,type:{name:type,state,completed,description:type}}}]};
}
test("matches actual event by both teams and time, with explicit provider score",()=>{
 const [update]=reconcileEspnFixtures([fixture],[event()],observed);
 assert.equal(update.fixture.fixture_id,1557517);
 assert.equal(update.patch.status_short,"1H");
 assert.equal(update.patch.elapsed,22);
 assert.equal(update.patch.home_score,1);
 assert.equal(update.patch.away_score,0);
 assert.equal(update.patch.updated_at,new Date(observed).toISOString());
 assert.match(update.patch.status_long,/^ESPN:/);
});
test("never guess a fixture on a different date, opponent, or swapped home/away",()=>{
 for(const wrong of [event({date:"2026-12-21T16:30:00Z"}),event({away:"Chelsea"}),event({home:"Manchester United",away:"Arsenal"})]) assert.equal(reconcileEspnFixtures([fixture],[wrong],observed).length,0);
});
test("reject ambiguous matches from either provider",()=>{
 assert.equal(reconcileEspnFixtures([fixture],[event(),event()],observed).length,0);
 assert.equal(reconcileEspnFixtures([fixture,{...fixture,fixture_id:2}],[event()],observed).length,0);
});
test("missing score or cancelled / pregame never turns into a fake result",()=>{
 for (const wrong of [event({homeScore:null}),event({awayScore:""}),event({type:"STATUS_CANCELED",state:"post",completed:true}),event({type:"STATUS_SCHEDULED",state:"pre"})]) assert.equal(reconcileEspnFixtures([fixture],[wrong],observed).length,0);
});
test("final only when ESPN explicitly marks completion",()=>{
 const final=event({type:"STATUS_FULL_TIME",state:"post",completed:true,clock:"90'+4'",homeScore:"2",awayScore:"1"});
 const finalObserved = observed + 2 * 3600_000;
 const [update]=reconcileEspnFixtures([fixture],[final],finalObserved);
 assert.equal(update.patch.status_short,"FT"); assert.equal(update.patch.finished_at,new Date(finalObserved).toISOString());
 assert.equal(reconcileEspnFixtures([fixture],[final],observed).length,0);
 assert.equal(reconcileEspnFixtures([fixture],[event({type:"STATUS_FULL_TIME",state:"post",completed:false})],observed).length,0);
});
test("never overwrite a later live period with an earlier backup sample",()=>{
 assert.equal(reconcileEspnFixtures([{...fixture,status_short:"2H",elapsed:70}],[event()],observed).length,0);
});
test("known short name allowed, no fuzzy matches",()=>{
 const brighton={...fixture,home_team_name:"Brighton",away_team_name:"Ipswich"};
 const mapped=event({home:"Brighton & Hove Albion",away:"Ipswich Town"});
 mapped.competitions[0].competitors[0].team.shortDisplayName="Brighton";
 assert.equal(reconcileEspnFixtures([brighton],[mapped],observed).length,1);
});
