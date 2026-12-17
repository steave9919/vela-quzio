import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { createClient } from "@libsql/client";
import pg from "pg";

const postgresUrl = process.env.DATABASE_URL;
const remoteUrl = process.env.TURSO_DATABASE_URL;
const remoteToken = process.env.TURSO_AUTH_TOKEN;
const usePostgres = Boolean(postgresUrl);
const useTurso = !usePostgres && Boolean(remoteUrl);

let sqlite;
let turso;
let postgres;

if (usePostgres) {
  postgres = new pg.Pool({
    connectionString: postgresUrl,
    ssl: postgresUrl.includes("sslmode=require") ? { rejectUnauthorized: false } : undefined
  });
} else if (useTurso) {
  turso = createClient({
    url: remoteUrl,
    authToken: remoteToken
  });
} else {
  const dataDir = path.join(process.cwd(), "data");
  fs.mkdirSync(dataDir, { recursive: true });
  sqlite = new DatabaseSync(path.join(dataDir, "vela.sqlite"));
}

const normalizeResult = (result) => {
  if (sqlite) return result;
  return {
    rows: result.rows ?? [],
    rowsAffected: Number(result.rowsAffected || 0)
  };
};

export const databaseMode = usePostgres ? "postgres" : useTurso ? "turso" : "sqlite";

const pgSql = (sql) => {
  let index = 0;
  return sql.replace(/\?/g, () => `$${++index}`);
};

export const all = async (sql, params = []) => {
  if (postgres) {
    const result = await postgres.query(pgSql(sql), params);
    return result.rows;
  }
  if (sqlite) return sqlite.prepare(sql).all(...params);
  const result = await turso.execute({ sql, args: params });
  return normalizeResult(result).rows;
};

export const get = async (sql, params = []) => {
  const rows = await all(sql, params);
  return rows[0];
};

export const run = async (sql, params = []) => {
  if (postgres) {
    const result = await postgres.query(pgSql(sql), params);
    return { rowsAffected: Number(result.rowCount || 0) };
  }
  if (sqlite) {
    const result = sqlite.prepare(sql).run(...params);
    return { rowsAffected: Number(result.changes || 0) };
  }
  const result = await turso.execute({ sql, args: params });
  return { rowsAffected: Number(normalizeResult(result).rowsAffected || 0) };
};

export const initDatabase = async (schemaStatements) => {
  if (postgres) {
    for (const statement of schemaStatements) await postgres.query(statement);
    return;
  }
  if (sqlite) {
    sqlite.exec("PRAGMA journal_mode = WAL;");
    sqlite.exec("PRAGMA foreign_keys = ON;");
    for (const statement of schemaStatements) sqlite.exec(statement);
    return;
  }

  for (const statement of schemaStatements) {
    await turso.execute(statement);
  }
};
