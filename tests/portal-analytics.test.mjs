import test from "node:test";
import assert from "node:assert/strict";
import { ranges,change,gaTotals,gaRows,gaDaily,searchTotals,gaRequest,PUBLIC_WEB_FILTER,PERIODS } from "../src/lib/portal-analytics.ts";
import { allowed } from "../src/lib/editorial-access.ts";
import { readBusinessSearch } from "../src/lib/admin-navigation.ts";

test("periods are consecutive, equal-length and exclude incomplete current days",()=>{
  const now=new Date("2026-12-20T05:00:00Z");
  for(const days of PERIODS){
    const {range,previousRange}=ranges(days,now,"America/Mexico_City",1);
    assert.equal(range.endDate,"2026-12-18");
    assert.equal((Date.parse(range.endDate)-Date.parse(range.startDate))/86400000+1,days);
    assert.equal((Date.parse(previousRange.endDate)-Date.parse(previousRange.startDate))/86400000+1,days);
    assert.equal(Date.parse(range.startDate)-Date.parse(previousRange.endDate),86400000);
  }
  assert.equal(ranges(7,now,"America/Los_Angeles",3).range.endDate,"2026-12-16");
});
test("parse actual GA values and compute mean engagement per active user",()=>{
  const r=gaTotals({rows:[{metricValues:["100","200","300","40","0.65","1200","80"].map(value=>({value}))}]});
  assert.deepEqual(r,{users:100,sessions:200,views:300,newUsers:40,engagementRate:0.65,engagementSeconds:15});
  assert.equal(gaTotals({}).users,null);
  assert.equal(gaTotals({rows:[{metricValues:[{value:"0"}]}]}).users,0);
  assert.equal(change(150,100),50);assert.equal(change(50,100),-50);assert.equal(change(2,0),null);
});
test("parse daily and dimension rows without fabricating missing values",()=>{
  assert.deepEqual(gaDaily({rows:[{dimensionValues:[{value:"20261218"}],metricValues:[{value:"50"},{value:"100"}]}]}),[{date:"2026-12-18",users:50,views:100}]);
  assert.deepEqual(gaRows({rows:[{dimensionValues:[{value:"Mexico"}],metricValues:[{value:"12"}]},{dimensionValues:[{value:"Missing"}]}]}),[{label:"Mexico",value:12}]);
  assert.deepEqual(searchTotals([]),{clicks:null,impressions:null,ctr:null,position:null});
  assert.deepEqual(searchTotals([{clicks:10,impressions:100,ctr:0.1,position:5}]),{clicks:10,impressions:100,ctr:0.1,position:5});
});
test("GA request restricts hosts and excludes private admin routes",()=>{
  const r=gaRequest({startDate:"2026-12-01",endDate:"2026-12-07"},["totalUsers"],"country");
  assert.deepEqual(r.dimensionFilter,PUBLIC_WEB_FILTER);
  const expressions=PUBLIC_WEB_FILTER.andGroup.expressions;
  assert.deepEqual(expressions[0].filter.inListFilter.values,["deldeporte.com","www.deldeporte.com"]);
  const re=new RegExp(expressions[1].notExpression.filter.stringFilter.value,"i");
  for(const path of ["/admin","/admin/articulos","/mis-estadisticas","/mi-redaccion","/auth"])assert.equal(re.test(path),true);
  assert.equal(re.test("/noticia/ejemplo"),false);
});
test("portal analytics is a recognized module and all analytics RPCs use admin-only permission",()=>{
  assert.deepEqual(readBusinessSearch({modulo:"portal"}),{modulo:"portal"});
  assert.equal(allowed(["admin"],"portalAnalytics"),true);
  for(const role of ["editor","redactor","contributor","fotografo"])assert.equal(allowed([role],"portalAnalytics"),false);
  assert.equal(allowed([],"portalAnalytics"),false);
});
