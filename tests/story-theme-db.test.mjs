// node --test tests/story-theme-db.test.mjs — PGlite en memoria, sin red.
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import assert from "node:assert/strict";

test("story_theme: only admin/editor or the server mark it, with valid, verified, non-borrowed content", async () => {
  const db = new PGlite("memory://");
  const id = n => "00000000-0000-4000-8000-" + String(n).padStart(12, "0");
  const as = (role, n = 0) => db.exec(`reset role; set request.uid='${n ? id(n) : ""}'; set role ${role}`);
  const theme = async n => (await db.query("select story_theme from public.articles where id=$1", [id(n)])).rows[0].story_theme;
  const mark = (n, value) => db.query("update public.articles set story_theme=$2 where id=$1", [id(n), value]);
  const denied = promise => assert.rejects(promise, e => e.code === "42501");
  try {
    await db.exec(`
      create role anon; create role authenticated; create role service_role;
      create schema app_private; grant usage on schema app_private to public;
      create table public.user_roles(user_id uuid, role text);
      create function app_private.editorial_access(roles_allowed text[]) returns boolean language sql stable security definer as $$
        select exists(select from public.user_roles where user_id=nullif(current_setting('request.uid',true),'')::uuid and role=any(roles_allowed)) $$;
      revoke all on function app_private.editorial_access(text[]) from public, anon, service_role;
      grant execute on function app_private.editorial_access(text[]) to authenticated;
      create table public.articles(id uuid primary key, title text, status text default 'published',
        published_at timestamptz default now(), is_original boolean not null default false,
        needs_source_review boolean not null default false, review_reason text);
      grant select (id, title) on public.articles to anon, authenticated;
      grant insert, update on public.articles to authenticated;
      grant all on public.articles to service_role;
      insert into public.user_roles values ('${id(1)}','contributor'),('${id(2)}','redactor'),('${id(3)}','editor'),('${id(4)}','admin');
    `);
    await db.exec(readFileSync("supabase/migrations/20261220000200_story_theme.sql", "utf8"));
    await db.exec(readFileSync("supabase/migrations/20261220000500_story_theme_service_role_fix.sql", "utf8"));
    await db.exec(`insert into public.articles(id,title,is_original,needs_source_review,review_reason) values
      ('${id(10)}','Normal',false,false,null),('${id(11)}','Original',true,false,null),
      ('${id(12)}','Marcada por calidad',false,true,null),('${id(13)}','Con motivo',false,false,'Revisar fuente')`);

    // Anónimo: lee el tema, no escribe.
    await as("anon");
    assert.equal(await theme(10), null);
    await denied(mark(10, "leyendas"));
    // Corresponsal, redactor y usuario sin rol: no marcan ni al insertar.
    for (const n of [1, 2, 9]) {
      await as("authenticated", n);
      await denied(mark(10, "leyendas"));
      await denied(db.query("insert into public.articles(id,title,story_theme) values($1,'x','leyendas')", [id(90 + n)]));
      await db.query("update public.articles set title='Normal' where id=$1", [id(10)]);
    }
    await as("authenticated", 3);
    await mark(10, "leyendas");
    await assert.rejects(mark(10, "inventado"), e => e.code === "23514");
    await assert.rejects(mark(10, "exclusivas"), e => e.code === "23514");
    await mark(11, "exclusivas");
    await assert.rejects(mark(12, "curiosidades"), /verified content/);
    await assert.rejects(mark(13, "curiosidades"), /verified content/);
    // Un redactor conserva el tema al editar otros campos, pero no lo quita.
    await as("authenticated", 2);
    await db.query("update public.articles set title='Normal editada' where id=$1", [id(10)]);
    await denied(mark(10, null));
    await as("authenticated", 4);
    await mark(10, "rivalidades");
    await mark(11, null);
    await as("service_role");
    // Match the production ACL: service_role cannot execute editorial_access.
    assert.equal((await db.query("select has_function_privilege(current_user,'app_private.editorial_access(text[])','EXECUTE') as allowed")).rows[0].allowed,false);
    await denied(db.query("select app_private.editorial_access('{admin,editor}')"));
    await db.query("insert into public.articles(id,title) values($1,'RSS sin tema')",[id(20)]);
    await db.query("insert into public.articles(id,title,status) values($1,'RSS revisión','review')",[id(21)]);
    await db.query("update public.articles set status='published' where id=$1",[id(21)]);
    await db.query("update public.articles set title='RSS actualizado' where id=$1",[id(20)]);
    await mark(11, "exclusivas");
    await assert.rejects(mark(12, "leyendas"), /verified content/);
    // Si llega un aviso de calidad, la publicación sale de la selección sin fallar.
    await db.query("update public.articles set needs_source_review=true where id=$1", [id(10)]);
    await db.exec("reset role");
    assert.equal(await theme(10), null);
    assert.equal(await theme(11), "exclusivas");
    assert.equal(await theme(12), null);
    assert.equal((await db.query("select count(*)::int n from public.articles")).rows[0].n, 6);
    assert.equal((await db.query("select title from public.articles where id=$1", [id(10)])).rows[0].title, "Normal editada");
  } finally { await db.close(); }
});
