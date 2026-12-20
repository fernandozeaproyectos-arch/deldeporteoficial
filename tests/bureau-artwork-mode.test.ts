import { test } from "node:test";
import assert from "node:assert/strict";
import { saveArtwork } from "../src/lib/bureau-artwork.server";
import type { Person } from "../src/lib/bureau";

const profile: Person = {slug:"madrid-test",name:"Corresponsal de prueba",city:"Madrid",country:"España",bio:"",portrait:"",instagram:"",tiktok:"",youtube:"",visible:false};
function fixture(error?: {code:string}, found = true) {
  const calls: string[] = [];
  const db = {
    storage: {from(){return {}}},
    from(table: string) {
      assert.equal(table,"bureaus");
      return {
        async insert(value: Person) { calls.push("insert"); assert.equal(value.slug,profile.slug); return {error}; },
        update(value: Person) {
          calls.push("update"); assert.equal(value.slug,profile.slug);
          return {eq(key:string,value:string){assert.equal(key,"slug");assert.equal(value,profile.slug);return {
            select(key:string){assert.equal(key,"slug");return {async maybeSingle(){return {error,data:found?{slug:profile.slug}:null}}}}
          }}};
        },
        async upsert() {calls.push("upsert");return {error};}
      };
    }
  };
  return {db,calls};
}
test("new collaborator cannot overwrite an existing identifier",async()=>{
  const f=fixture({code:"23505"});
  await assert.rejects(saveArtwork(f.db,{op:"profile",mode:"create",value:profile}),/identificador ya existe/);
  assert.deepEqual(f.calls,["insert"]);
});
test("new collaborator uses exclusive insertion",async()=>{
  const f=fixture();await saveArtwork(f.db,{op:"profile",mode:"create",value:profile});
  assert.deepEqual(f.calls,["insert"]);
});
test("editing only updates the selected profile",async()=>{
  const f=fixture();await saveArtwork(f.db,{op:"profile",mode:"update",value:profile});
  assert.deepEqual(f.calls,["update"]);
});
test("editing a missing profile does not silently recreate it",async()=>{
  const f=fixture(undefined,false);
  await assert.rejects(saveArtwork(f.db,{op:"profile",mode:"update",value:profile}),/No se pudo guardar/);
  assert.deepEqual(f.calls,["update"]);
});
test("existing callers without an explicit mode remain compatible",async()=>{
  const f=fixture();await saveArtwork(f.db,{op:"profile",value:profile});
  assert.deepEqual(f.calls,["upsert"]);
});
