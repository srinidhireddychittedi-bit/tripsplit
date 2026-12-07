import { PGlite } from "@electric-sql/pglite";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

/** The parts of a Supabase database that the migrations rely on. */
const SUPABASE_STUB = `
  create role anon nologin;
  create role authenticated nologin;
  create schema auth;
  create table auth.users (
    id uuid primary key,
    email text,
    raw_user_meta_data jsonb not null default '{}'
  );
  create function auth.jwt() returns jsonb language sql stable as
    $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
  create function auth.uid() returns uuid language sql stable as
    $$ select (auth.jwt() ->> 'sub')::uuid $$;
  grant usage on schema auth to anon, authenticated;
  grant usage on schema public to anon, authenticated;
  -- Supabase grants new objects to the API roles by default; the migrations must undo it.
  alter default privileges in schema public grant all on tables to anon, authenticated;
  alter default privileges in schema public grant all on functions to anon, authenticated;
`;

export async function createDatabase() {
  const db = new PGlite();
  await db.exec(SUPABASE_STUB);
  const dir = join(process.cwd(), "supabase/migrations");
  for (const file of readdirSync(dir).sort()) {
    await db.exec(readFileSync(join(dir, file), "utf8"));
  }
  return db;
}

export type User = { id: string; anonymous?: boolean };

export async function createUser(
  db: PGlite,
  name: string,
  { anonymous = false } = {},
): Promise<User> {
  const id = crypto.randomUUID();
  await db.query(
    "insert into auth.users (id, email, raw_user_meta_data) values ($1, $2, $3)",
    [
      id,
      anonymous ? null : `${name}@example.test`,
      anonymous ? {} : { display_name: name },
    ],
  );
  return { id, anonymous };
}

/** Runs one statement the way the Data API would for this user (null = signed out). */
export async function as<T = Record<string, unknown>>(
  db: PGlite,
  user: User | null,
  sql: string,
  params: unknown[] = [],
): Promise<T[]> {
  const claims = user
    ? JSON.stringify({ sub: user.id, is_anonymous: user.anonymous ?? false })
    : "";
  await db.query("select set_config('request.jwt.claims', $1, false)", [claims]);
  await db.exec(`set role ${user ? "authenticated" : "anon"}`);
  try {
    return (await db.query<T>(sql, params)).rows;
  } finally {
    await db.exec("reset role");
  }
}
