import { PGlite } from "@electric-sql/pglite";
import fs from "node:fs";
const db = new PGlite();
try {
  await db.exec(
    `create schema auth;create schema storage;create role anon;create role authenticated;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql as $$ select current_setting('test.id')::uuid $$; create publication supabase_realtime;create table storage.objects(bucket_id text,name text); create table storage.buckets(id text,name text,public boolean,file_size_limit int,allowed_mime_types text[]);create function storage.foldername(text) returns text[] language sql as $$ select string_to_array($1,'/') $$;grant usage on schema auth to authenticated;`,
  );
  await db.exec(fs.readFileSync("supabase.sql", "utf8"));
  console.log("schema passed");
  const [a, b] = [crypto.randomUUID(), crypto.randomUUID()];
  await db.exec(
    `insert into auth.users values ('${a}'),('${b}');set role authenticated;`,
  );
  for (const id of [a, b])
    await db.exec(
      `set test.id='${id}';insert into profiles(id,name,dob,gender,preference,city,photos) values('${id}','test','1990-01-01','Man','Everyone','test',array['${id}/${crypto.randomUUID()}'])`,
    );
  console.log(
    (await db.query(`select count(*) from browse(false,20,18,99,'')`)).rows,
  );
  await db.exec(
    `select react_to('${a}','like');set test.id='${a}';select react_to('${b}','like');insert into messages(room,sender,body) select id,'${a}','test' from matches;`,
  );
  console.log((await db.query("select count(*) from messages")).rows);
  await db.exec(`select react_to('${b}','block')`);
  console.log((await db.query("select count(*) from messages")).rows);
} catch (e) {
  console.log(e.message, e.position, e.where);
}
await db.close();
