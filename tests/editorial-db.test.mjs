// node --test tests/editorial-db.test.mjs — no network or connection string.
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
const db = new PGlite("memory://");
const sql = (file) => readFileSync("supabase/migrations/"+file+".sql","utf8");
const id = n => "00000000-0000-4000-8000-"+String(n).padStart(12,"0");
const as = async (n) => db.exec(`reset role; set role ${n===0?"anon":n===9?"service_role":"authenticated"}; set request.jwt.claims='{"session_id":"${id(n)}"}'; set request.uid='${n===0||n===9?"":id(n)}'`);
const run = async query => (await db.query(query)).rows;
const reject = query => assert.rejects(run(query),e=>["42501","P0001"].includes(e.code));
const submit=(key="NULL",send=false)=>`select save_submission(${key},'Madrid','Texto','Primera versión','futbol',${send}) as id`;
const insert=(slug,state,n)=>`insert into articles(title,slug,author_id,status) values ('Texto','${slug}','${id(n)}','${state}')`;
let a,b;
before(async()=>{
 const fields=readFileSync("src/lib/article-projection.ts","utf8").match(/PUBLIC_ARTICLE_FIELDS = "([^"]+)"/)[1].split(",");
 const special="id slug title author status featured category published_at updated_at is_original".split(" ");
 await db.exec(`
 create role anon; create role authenticated; create role service_role bypassrls;
 create schema auth; create schema storage;
 create table auth.sessions(id uuid,user_id uuid,not_after timestamptz);
 create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
 grant usage on schema auth,storage to public;
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.uid',true),'')::uuid$$;
 create type app_role as enum ('admin','editor','redactor','fotografo');
 create type article_category as enum ('futbol');
 create type article_status as enum ('draft','review','scheduled','published','archived');
 create table user_roles(user_id uuid,role app_role);
 create table profiles(id uuid primary key,display_name text,email text,bio text,avatar_url text,twitter_url text,linkedin_url text);
 create table app_secrets(key text,value text);
 create table articles(id uuid primary key default gen_random_uuid(),slug text unique,title text,author_id uuid,editor_id uuid,
 author text not null default 'Redacción DelDeporte',status article_status default 'published',featured boolean default false,
 category article_category, updated_at timestamptz default now(), published_at timestamptz default now(),scheduled_at timestamptz, review_reason text,
 ${fields.filter(k=>!special.includes(k)).map(k=>k+" text").join(",")});
 create table storage.objects(bucket_id text,name text);
 alter table storage.objects enable row level security;
 create policy legacy_storage on storage.objects for all to authenticated using(true) with check(true);
 grant all on storage.objects to authenticated;
 grant all on all tables in schema public to anon,authenticated,service_role;
 create policy read_articles on articles for select using(status='published');
 create policy own_profiles on profiles for select using(id=auth.uid());
 create policy own_roles on user_roles for select using(user_id=auth.uid());
 insert into articles(title,slug,author,content) values ('Histórico','legacy','Firma original','Texto original');`);
 await db.exec(sql("20260804234009_a664458a-c447-4b99-8070-45c1175aaf67").split("-- ig_posts")[0]);
 const schedule=sql("20260614020556_e6cd7265-bb31-44b0-aa25-06d614ada645");
 await db.exec(schedule.slice(schedule.indexOf("CREATE OR REPLACE FUNCTION public.publish_scheduled_articles()"),schedule.indexOf("-- Crons")));
 await db.exec(sql("20261212000100_contributor_role"));
 await db.exec(sql("20261212000200_editorial_security"));
 await db.exec(sql("20261212000300_editorial_photo_scope"));
 await db.exec(sql("20261212000400_public_cover_status"));
 for (const [n,role] of Object.entries({1:"contributor",2:"contributor",3:"redactor",4:"fotografo",5:"editor",6:"admin",7:null})) {
   await db.exec(`insert into auth.sessions values ('${id(n)}','${id(n)}');insert into profiles values ('${id(n)}','Firma ${n}','private@example.invalid');`+(role?`insert into user_roles values ('${id(n)}','${role}')`:""));
 }
 await as(1); a=(await run(submit()))[0].id;
 await as(2); b=(await run(submit()))[0].id;
});
after(()=>db.close());
test("anonymous sees only published public fields",async()=>{
 await as(0); assert.deepEqual(await run("select slug from articles"),[{slug:"legacy"}]);
 for(const q of ["select email from profiles","select author_id from articles","select review_reason from articles",submit(),insert("anon","published",1)]) await reject(q);
});
test("no role grants no editorial rights",async()=>{
 await as(7); await reject(submit()); await reject(insert("none","draft",7));
 assert.deepEqual(await run("select id from articles where status='draft'"),[]);
});
test("A can read and edit only its own draft",async()=>{
 await as(1); assert.deepEqual(await run("select id from my_submissions()"),[{id:a}]);
 assert.deepEqual(await run("select id from articles where status='draft'"),[{id:a}]);
 await run(submit(`'${a}'`)); await reject(submit(`'${b}'`));
 assert.deepEqual(await run(`update articles set title='Other' where id='${b}' returning id`),[]);
 assert.deepEqual(await run(`select email from profiles where id='${id(2)}'`),[]);
});
test("no direct insert, schedule, publish, delete, attribution or role changes",async()=>{
 await as(1);
 await reject(insert("bad","published",1));
 for(const patch of ["status='published'","status='scheduled'","author_id=null","featured=true","is_original=false"])
   assert.deepEqual(await run(`update articles set ${patch} where id='${a}' returning id`),[]);
 assert.deepEqual(await run(`delete from articles where id='${a}' returning id`),[]);
 for(const q of [`insert into user_roles values ('${id(1)}','admin')`,`select reassign_article('${a}','${id(2)}','reason')`,"select value from app_secrets","update profiles set email='other'","insert into storage.objects values('article-images','test')"]) await reject(q);
});
test("review freezes the submission",async()=>{
 await as(1); await run(submit(`'${a}'`,true)); await reject(submit(`'${a}'`));
});
test("editor preserves creator, original signature and approval",async()=>{
 await as(5); await reject(`update articles set author='Other' where id='${a}'`);
 await run(`update articles set title='Editado',status='published' where id='${a}'`);
 await as(9);
 assert.deepEqual(await run(`select author_id,author,created_by,editor_id,approved_by from articles where id='${a}'`),
 [{author_id:id(1),author:"Firma 1",created_by:id(1),editor_id:id(5),approved_by:id(5)}]);
 await as(1); await reject(submit(`'${a}'`));
});
test("automation cannot change originals, RSS remains writable",async()=>{
 await as(9);
 for(const q of ["update articles set image_url=null","update articles set content='bot'","delete from articles"])
   await reject(q+" where is_original");
 await run("insert into articles(slug,title,content_origin) values('rss','RSS','automated')");
 await run("update articles set title='Actualizado' where slug='rss'");
 assert.deepEqual(await run("select title from articles where slug='rss'"),[{title:"Actualizado"}]);
 assert.deepEqual(await run("select author,content,content_origin from articles where slug='legacy'"),[{author:"Firma original",content:"Texto original",content_origin:null}]);
});
test("redactor can draft but cannot publish",async()=>{
 await as(3); await run(insert("redactor","draft",3)); await reject(insert("pub","published",3));
 await reject(insert("other","draft",2));
 await reject("update articles set status='published' where slug='redactor'");
 await run("update articles set status='review' where slug='redactor'");
});
test("photographer reads only assigned material and cannot bypass staging",async()=>{
 await as(4); await reject(insert("photo","draft",4));
 await reject(`insert into storage.objects values('article-images','${id(4)}/img.jpg')`);
 await reject("insert into storage.objects values('article-images','other/img.jpg')");
 assert.equal((await run("select title from articles where slug='redactor'")).length,0);
 await as(5);
 await run(`insert into article_photo_access select id,'${id(4)}' from articles where slug='redactor'`);
 await as(4);
 assert.equal((await run("select title from articles where slug='redactor'")).length,1);
});
test("admin reassignment is audited",async()=>{
 await as(6); await run(`select reassign_article('${a}','${id(2)}','Corrección')`);
 await db.exec("reset role");
 assert.deepEqual(await run("select previous_signature,next_signature,actor from app_private.author_changes"),
 [{previous_signature:"Firma 1",next_signature:"Firma 2",actor:id(6)}]);
});

test("only publishers change the signature of a newsroom story, and it is audited",async()=>{
 await db.exec("reset role"); await db.exec(sql("20261227000200_article_author"));
 const [{id:n,origin}]=await run("select id,content_origin as origin from articles where slug='legacy'"); assert.equal(origin,null);
 for (const who of [0,1,3,4,7,9]) { await as(who); await reject(`select set_article_author('${n}','EL KELBYS')`); }
 await as(5); await run(`select set_article_author('${n}','  EL   KELBYS ')`);
 await reject(`select set_article_author('${n}',' ')`); await reject(`select set_article_author('${a}','Otra firma')`);
 await reject(`update articles set author='Directo' where id='${n}'`);
 await db.exec("reset role");
 assert.deepEqual(await run("select author,content_origin,content,status::text from articles where slug='legacy'"),[{author:"EL KELBYS",content_origin:"newsroom",content:"Texto original",status:"published"}]);
 assert.deepEqual(await run("select previous_signature,next_signature,actor from app_private.author_changes where article_id='"+n+"'"),[{previous_signature:"Firma original",next_signature:"EL KELBYS",actor:id(5)}]);
});
test("scheduled original requires an editor and the private scheduler",async()=>{
 await as(2); await reject("select publish_scheduled_articles()");
 await as(5); await reject("select publish_scheduled_articles()");
 await run(`update articles set status='scheduled',scheduled_at=now() where id='${b}'`);
 await as(2); await reject(submit(`'${b}'`));
 await db.exec("reset role; select publish_scheduled_articles()");
 assert.deepEqual(await run(`select status,author_id,approved_by from articles where id='${b}'`),[{status:"published",author_id:id(2),approved_by:id(5)}]);
});
test("published and approved articles cannot be reopened by a redactor",async()=>{
 await as(5);
 await run("update articles set status='published' where slug='redactor'");
 await as(3);
 assert.deepEqual(await run("update articles set status='draft' where slug='redactor' returning id"),[]);
 await as(5);
 await run("update articles set status='draft' where slug='redactor'");
 await as(3);
 assert.deepEqual(await run("update articles set title='Changed' where slug='redactor' returning id"),[]);
});
test("denies overlapping contributor and editor privileges",async()=>{
 await db.exec(`reset role; insert into user_roles values ('${id(1)}','editor')`);
 await as(1); await reject(submit()); await reject(insert("mixed","published",1));
 assert.deepEqual(await run("select id from articles where status='draft'"),[]);
});
test("private dispatch storage and admin settings survive migration",async()=>{
 await db.exec('reset role');
 for(const name of ['20261212000500_correspondents','20261212000600_quick_media','20261212000700_long_video']) await db.exec(sql(name))
 assert.deepEqual(await run("select public,file_size_limit::int from storage.buckets where id='dispatch-media'"),[{public:false,file_size_limit:2000000000}])
 await db.exec("insert into storage.objects values ('dispatch-media','private')")
 for(const n of [1,2,5,6]){
  await as(n)
  await reject("update dispatch_limits set mb=3")
  await reject("insert into storage.objects values ('dispatch-media','hidden')")
  assert.deepEqual(await run("select name from storage.objects where bucket_id='dispatch-media'"),[])
 }
 await as(9)
 assert.deepEqual(await run("select mb,seconds from dispatch_limits"),[{mb:2000,seconds:3600}])
 await run("update dispatch_limits set mb=400,seconds=1200")
 await assert.rejects(run("update dispatch_limits set seconds=3601"))
})
test("Mi redacción: perfil privado, proyecto asignado y firma protegida en los seis formatos",async()=>{
 await db.exec(`reset role;
 create type article_type as enum ('video','galeria','noticia','reportaje','entrevista');
 insert into bureaus(slug,name,city,country,visible,account)
 values('prueba-privada','Corresponsal de prueba','Prueba','Prueba',false,'${id(2)}');
 insert into bureau_series(slug,bureau,name,visible)
 values('proyecto-prueba-privada','prueba-privada','Proyecto privado de prueba',false);
 insert into dispatch_files(id,owner_id,mime) values('${id(77)}','${id(2)}','image/jpeg'),('${id(78)}','${id(2)}','video/mp4');`);
 const base={bureau:"prueba-privada",project:"proyecto-prueba-privada",category:"futbol",title:"Prueba local",description:"Solo en memoria",kind:"Artículo",mode:"review"};
 const save=async data=>(await db.query('select quick_dispatch($1::jsonb) as item',[JSON.stringify({...base,...data})])).rows[0].item;
 await as(2)
 await assert.rejects(save({mode:"publish"}),/Forbidden/)
 await assert.rejects(save({project:"desde-madrid-con-el-kelbys"}),/Invalid project/)
 await assert.rejects(save({bureau:"el-kelbys"}),/No data|no rows|no data/i)
 const items=[]
 for(const entry of [
  {kind:"Vídeo",asset:id(78)},
  {kind:"Vídeo",url:"https://www.youtube.com/shorts/abcdefghijk",topic:"Short"},
  {kind:"Fotografía",poster:id(77)},
  {kind:"Artículo",body:"Texto local"},
  {kind:"Vídeo",topic:"Entrevista",url:"https://www.youtube.com/watch?v=abcdefghijZ"},
  {kind:"Directo",stream:"En vivo",url:"https://www.tiktok.com/@ejemplo/live",begins:"2026-12-12T10:00Z",ends:"2026-12-12T11:00Z"}
 ])items.push(await save(entry))
 await as(0)
 assert.equal((await run("select id from articles where title='Prueba local'")).length,0)
 await db.exec("reset role")
 assert.equal((await run(`select id from articles where author_id='${id(2)}' and author='Corresponsal de prueba' and status='review' and title='Prueba local'`)).length,6)
 assert.equal((await run("select article from bureau_stories where topic in ('Short','Entrevista')")).length,2)
 assert.equal((await run("select article from bureau_stories where confirmed=true")).length,0)
})

test('Direct dispatch: own public material only, later edits and admin withdrawal',async()=>{
 await db.exec(sql('20261212000800_direct_dispatch'))
 const base={mode:'direct',bureau:'prueba-privada',kind:'Vídeo',category:'futbol',url:'https://www.youtube.com/watch?v=abcdefghijk'}
 const save=async data=>(await db.query('select quick_dispatch($1::jsonb) as item',[JSON.stringify({...base,...data})])).rows[0].item
 await as(2)
 await assert.rejects(save({}),/Private profile/)
 await db.exec("reset role; update bureaus set visible=true where slug='prueba-privada'")
 await as(2)
 await assert.rejects(save({project:'proyecto-prueba-privada'}),/Private profile/)
 await assert.rejects(save({url:''}),/Missing video/)
 await assert.rejects(save({kind:'Artículo',url:''}),/Empty article/)
 const item=await save({})
 const read=async()=> (await run(`select title,updated_at::text as version,published_at,author from articles where id='${item}'`))[0]
 await as(0)
 const orig=await read()
 assert.match(orig.title,/Vídeo/)
 const edit={item,version:orig.version,title:'Gol'}
 await as(1)
 await assert.rejects(save(edit))
 await as(2)
 await save(edit)
 await as(0)
 assert.deepEqual(await read(),{...orig,title:'Gol'})
 const remove=`select withdraw_dispatch('${item}')`
 await as(2); await reject(remove)
 await as(6); await run(remove)
 await as(0); assert.equal(await read(),undefined)
 await as(2); await assert.rejects(save(edit))
})

test("autonomous live grants, channel checks, ownership, suspension and audit",async()=>{
 await db.exec(`reset role; delete from user_roles where user_id='${id(1)}' and role='editor';
 insert into bureaus(slug,name,city,country,tiktok,youtube,visible,account) values('el-kelbys','EL KELBYS','Madrid','España','https://www.tiktok.com/@elkelbys','https://www.youtube.com/@kelbys7',true,'${id(1)}') on conflict(slug) do update set account=excluded.account,visible=true;`)
 await db.exec(sql("20261212000900_autonomous_live"))
 const base={mode:"direct",kind:"Directo",title:"Estadio",category:"futbol",confirmed:true,bureau:"el-kelbys",liveSource:"tt",url:"https://www.tiktok.com/@elkelbys/live"}
 const start=async v=>(await db.query('select quick_dispatch($1::jsonb) as id',[JSON.stringify({...base,...v})])).rows[0].id
 const config="select configure_live('el-kelbys','{\"enabled\":true,\"official_tt\":true,\"official_yt\":false,\"channel\":\"\",\"minutes\":90}')"
 await as(2);await assert.rejects(start({}));await assert.rejects(start({bureau:'prueba-privada'}))
 await as(1);await reject(config);await reject("select * from live_history")
 await assert.rejects(start({confirmed:false}))
 const official={liveSource:"tt-team",url:"https://www.tiktok.com/@deldeporte/live"}
 await as(2);await assert.rejects(start({...official,bureau:"prueba-privada"}))
 await as(1)
 const first=await start(official)
 await run("select set_dispatch_stream('"+first+"','Finalizada',false)")
 await as(6);await run(config.replace('official_tt":true','official_tt":false'))
 await as(1);await assert.rejects(start(official));await assert.rejects(start({url:official.url}))
 const yt={liveSource:"yt",url:"https://www.youtube.com/watch?v=abcdefghijk"}
 await assert.rejects(start(yt))
 const item=await start({})
 const change=(state)=>"select set_dispatch_stream('"+item+"','"+state+"',true)"
 await assert.rejects(start({}));await run(change('Ampliar'))
 await as(2);await reject(change('Finalizada'))
 await as(6);await run(change("Cancelada"));await as(1);await reject(change("En vivo"));await reject(change("Ampliar"));await assert.rejects(start({}))
 await as(6);await run(change("En vivo"));await as(1);await run(change("Finalizada"))
 await as(6);await run(config);await as(1);const other=await start(official)
 await as(6);await run("select withdraw_dispatch('"+other+"')")
 await db.exec("reset role; insert into live_channels(video,channel) values('"+yt.url+"','https://www.youtube.com/@kelbys7')")
 await as(1);await start(yt);await db.exec("reset role")
 assert.equal((await run("select action from live_history where action='Retirada'")).length,1)
 assert.equal((await run("select action from live_history where action='Activada'")).length,4)
})
test("live timeout logged without a scheduled task and permission revocation prevents restart",async()=>{
 await db.exec("reset role; update bureau_stories set ends_at=now()-interval '1 second' where stream='En vivo' and confirmed")
 assert.equal((await run("select * from live_log where action='Vencida'")).length,1)
 await as(0);await reject("select * from live_log")
 await as(6);await run("select configure_live('el-kelbys','{\"enabled\":false,\"official_tt\":false,\"official_yt\":false,\"channel\":\"\",\"minutes\":60}')")
 await as(1)
 const payload={mode:"direct",kind:"Directo",title:"Desde Madrid",category:"futbol",confirmed:true,bureau:"el-kelbys",liveSource:"tt",url:"https://www.tiktok.com/@elkelbys/live"}
 await assert.rejects(db.query("select quick_dispatch($1::jsonb)",[JSON.stringify(payload)]))
 await assert.rejects(db.query("select app_private.quick_dispatch($1::jsonb)",[JSON.stringify(payload)]))
})
test("only the backend may record limited live failure codes",async()=>{
 await db.exec("reset role")
 await db.exec(sql("20261213000100_live_failure"))
 const note="select note_live_failure('"+id(1)+"','Activar','Conflicto')"
 await as(0);await reject(note)
 await as(1);await reject(note)
 await as(9);await run(note);await run(note);await run(note.replace("Conflicto","invalid"))
 assert.deepEqual(await run("select action,bureau from live_log where action like 'Error%'"),[{action:"Error · Activar · Conflicto",bureau:"el-kelbys"}])
})
test("delegated desk: authorization, byline, retries, history, galleries and scheduling",async()=>{
 await db.exec("reset role; alter table articles alter column gallery_images type jsonb using gallery_images::jsonb;")
 await db.exec(sql("20261213000300_delegated_dispatch"))
 const base={delegated:true,authorized:true,mode:"publish",bureau:"el-kelbys",kind:"Artículo",category:"futbol",title:"Cobertura",body:"Texto delegado"}
 const save=async(n,v={})=>(await db.query("select quick_dispatch($1::jsonb) as item",[JSON.stringify({...base,...v,requestId:id(n)})])).rows[0].item
 for(const n of [0,1,2,3,4,5,7,9]){
  await as(n);await assert.rejects(save(100));await assert.rejects(run("select * from app_private.delegated_history"))
 }
 await as(6)
 await assert.rejects(save(100,{authorized:false}))
 const item=await save(100)
 assert.equal(item,await save(100))
 const read=async i=>{await db.exec("reset role");const row=(await run("select author,author_id,created_by,status,updated_at::text as version from articles where id='"+i+"'"))[0];await as(6);return row}
 const first=await read(item)
 assert.equal(first.author_id,id(1));assert.equal(first.author,"EL KELBYS");assert.equal(first.created_by,id(6))
 const edit={item,version:first.version,title:"Edición",topic:'Reportaje'}
 await assert.rejects(save(101,{...edit,bureau:"prueba-privada"}))
 await save(101,edit)
 assert.equal((await read(item)).author,first.author)
 await assert.rejects(save(102,{mode:'schedule',scheduledAt:"2000-01-01"}))
 const draft=await save(103,{mode:"draft"})
 const scheduled=await save(104,{item:draft,version:(await read(draft)).version,mode:"schedule",scheduledAt:"2099-01-01"})
 assert.equal((await read(scheduled)).status,"scheduled")
 await db.exec("reset role;update articles set scheduled_at=now() where id='"+draft+"';select publish_scheduled_articles()")
 assert.equal((await read(draft)).status,"published")
 await db.exec("reset role")
 assert.equal((await run("select * from app_private.delegated_history where article='"+item+"' and actor='"+id(6)+"'")).length,2)
 await db.exec("reset role;insert into dispatch_files(id,owner_id,mime) values "+[110,111,112].map(n=>"('"+id(n)+"','"+id(n===112?2:6)+"','image/jpeg')").join(","))
 await as(6)
 await assert.rejects(save(105,{kind:"Fotografía",poster:id(110),gallery:[id(112)]}))
 const gallery=await save(106,{kind:"Fotografía",poster:id(110),gallery:[id(111)]})
 assert.equal((await run("select gallery_images from articles where id='"+gallery+"'"))[0].gallery_images[0].url,"/api/public/media/"+id(111))
 await save(107,{kind:"Vídeo",url:"https://www.youtube.com/watch?v=ZZZZZZZZZZZ"})
 await assert.rejects(save(108,{kind:"Vídeo",url:"https://www.youtube.com/shorts/ZZZZZZZZZZZ"}))
 const live={kind:"Directo",confirmed:true,liveSource:"tt",url:"https://www.tiktok.com/@elkelbys/live"}
 await assert.rejects(save(109,{...live,liveSource:"tt-team",url:"https://www.tiktok.com/@deldeporte/live"}))
 const l=await save(110,live)
 await assert.rejects(save(111,live))
 await run("select set_dispatch_stream('"+l+"','Ampliar',false)")
 await run("select set_dispatch_stream('"+l+"','Finalizada',false)")
 await as(2);await assert.rejects(save(112,{...edit,delegated:false,mode:"direct"}))
})

test("delegation preserves autonomous live, private drafts and channel isolation",async()=>{
 const permission={enabled:true,official_tt:true,official_yt:false,minutes:45,channel:""}
 await as(6)
 await db.query("select configure_live('el-kelbys',$1)",[JSON.stringify(permission)])
 const start=async v=>(await db.query("select quick_dispatch($1) id",[JSON.stringify({mode:"direct",kind:"Directo",confirmed:true,category:"futbol",title:"Desde Madrid",bureau:"el-kelbys",liveSource:"tt",url:"https://www.tiktok.com/@elkelbys/live",...v})])).rows[0].id
 const official={mode:"publish",delegated:true,authorized:true,requestId:id(201),liveSource:"tt-team",url:"https://www.tiktok.com/@deldeporte/live"}
 await assert.rejects(start({...official,confirmed:false}))
 const item=await start(official)
 await as(2)
 await assert.rejects(run("select set_dispatch_stream('"+item+"','Finalizada',false)"))
 await as(6)
 await run("select set_dispatch_stream('"+item+"','Finalizada',false)")
 await as(1)
 await assert.rejects(start({...official,requestId:id(202)}))
 const own=await start({})
 await run("select set_dispatch_stream('"+own+"','Ampliar',false)")
 await run("select set_dispatch_stream('"+own+"','Finalizada',false)")
 await as(6)
 const draft=await start({kind:'Artículo',mode:'draft',delegated:true,authorized:true,requestId:id(204),url:'',body:'Original'})
 await assert.rejects(start({kind:'Artículo',mode:'publish',delegated:true,authorized:true,requestId:id(205),url:'',body:'Texto',item:draft,version:'2020-01-01'}))
 await as(0)
 assert.equal((await run("select id from articles where id='"+draft+"'")).length,0)
 await db.exec("reset role")
 assert.equal((await run("select action from live_history where item='"+own+"'")).length,3)
})
