import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import assert from "node:assert/strict";

test("Attachment RPC only allows trusted server, binds video and owner, preserves manual covers", async () => {
  const db = new PGlite("memory://");
  const id = n => "00000000-0000-4000-8000-" + String(n).padStart(12,"0");
  const video = "https://www.youtube.com/shorts/mu-tIi_fzHs";
  const source = "https://i.ytimg.com/vi/mu-tIi_fzHs/hqdefault.jpg";
  const call = async (article, file, owner=id(10), url=video, image=source) =>
    (await db.query("select public.attach_correspondent_thumbnail($1,$2,$3,$4,$5) as ok",
      [article,url,file,owner,image])).rows[0].ok;
  try {
    await db.exec(`
      create role anon; create role authenticated; create role service_role;
      create table public.articles (
        id uuid primary key, author_id uuid, created_by uuid, author text, status text,
        is_original boolean, content_origin text, article_type text, video_url text,
        image_url text, image_status text, image_original_url text, image_source_url text,
        image_credit text, image_caption text, image_checked_at timestamptz, image_rejection_reason text
      );
      create table public.dispatch_files(id uuid primary key, owner_id uuid, mime text, article uuid references public.articles);
      create table public.bureau_stories(article uuid primary key references public.articles, kind text, stream text, poster uuid references public.dispatch_files);
      create function public.guard_original() returns trigger language plpgsql as $$ begin
        if current_user='service_role' and old.is_original then raise exception 'Protected original'; end if; return new;
      end $$;
      create trigger guard before update on public.articles for each row execute function public.guard_original();
    `);
    await db.exec(readFileSync("supabase/migrations/20261219000100_correspondent_thumbnails.sql","utf8"));
    await db.exec(readFileSync("supabase/migrations/20261220000300_correspondent_tiktok_thumbnails.sql","utf8"));
    const tik = "https://www.tiktok.com/@other/video/123456789";
    for (let n=1;n<=5;n++) {
      await db.query("insert into articles(id,author_id,author,status,is_original,content_origin,article_type,video_url,image_url) values($1,$2,'Kelbys',$3,true,'correspondent','video',$4,$5)",
        [id(n),id(10),n===4?"archived":"published",n===5?tik:video,n===2?"manual":null]);
      await db.query("insert into bureau_stories(article,kind) values($1,'Vídeo')",[id(n)]);
    }
    for (const role of ["anon","authenticated"]) {
      await db.exec("set role "+role);
      await assert.rejects(call(id(1),id(20)), /permission denied/i);
      await db.exec("reset role");
    }
    await db.exec("set role service_role");
    assert.equal(await call(id(1),id(20),id(11)),false);
    assert.equal(await call(id(1),id(20),id(10),video,"https://evil.invalid/cover.jpg"),false);
    assert.equal(await call(id(2),id(20)),false);
    assert.equal(await call(id(4),id(20)),false);
    assert.equal(await call(id(1),id(20)),true);
    assert.equal(await call(id(1),id(21)),false);
    assert.equal(await call(id(3),null,id(10),video,null),false);
    assert.equal(await call(id(5),id(22),id(10),tik,"https://p16.tiktokcdn.com/cover.jpg"),false);
    assert.equal(await call(id(5),id(22),id(10),tik,tik),true);
    await db.exec("reset role");
    assert.deepEqual((await db.query("select image_url,image_status,author,status from articles where id=$1",[id(1)])).rows,
      [{image_url:"/api/public/media/"+id(20),image_status:"stored",author:"Kelbys",status:"published"}]);
    assert.equal((await db.query("select poster from bureau_stories where article=$1",[id(1)])).rows[0].poster,id(20));
    assert.equal((await db.query("select count(*)::int as n from dispatch_files")).rows[0].n,2);
    assert.deepEqual((await db.query("select image_original_url,image_source_url,image_credit from articles where id=$1",[id(5)])).rows,[{image_original_url:"/api/public/media/"+id(22),image_source_url:tik,image_credit:"Kelbys / TikTok"}]);
    assert.equal((await db.query("select image_url from articles where id=$1",[id(2)])).rows[0].image_url,"manual");
    assert.ok((await db.query("select image_checked_at from articles where id=$1",[id(3)])).rows[0].image_checked_at);
  } finally { await db.close(); }
});
