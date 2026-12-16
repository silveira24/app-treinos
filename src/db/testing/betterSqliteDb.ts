/**
 * Implementação de `Db` com better-sqlite3, para testes no Node.
 * Não importe este arquivo no app (better-sqlite3 é módulo nativo do Node).
 */
import Database from "better-sqlite3";

import { prepararBanco } from "../setup";
import type { Db } from "../types";

export type TestDb = Db & { close(): void };

/** Abre um banco better-sqlite3 (padrão: em memória) com chaves estrangeiras ligadas. */
export function createBetterSqliteDb(filename = ":memory:"): TestDb {
  const sqlite = new Database(filename);
  sqlite.pragma("foreign_keys = ON");
  let emTransacao = false;

  return {
    async run(sql, params = []) {
      const r = sqlite.prepare(sql).run(...params);
      return { changes: r.changes, lastInsertRowId: Number(r.lastInsertRowid) };
    },
    async all<T>(sql: string, params: (string | number | null)[] = []) {
      return sqlite.prepare(sql).all(...params) as T[];
    },
    async get<T>(sql: string, params: (string | number | null)[] = []) {
      return (sqlite.prepare(sql).get(...params) as T | undefined) ?? null;
    },
    async exec(sql) {
      sqlite.exec(sql);
    },
    async transaction<T>(fn: () => Promise<T>): Promise<T> {
      if (emTransacao) return fn();
      emTransacao = true;
      sqlite.exec("BEGIN");
      try {
        const resultado = await fn();
        sqlite.exec("COMMIT");
        return resultado;
      } catch (e) {
        sqlite.exec("ROLLBACK");
        throw e;
      } finally {
        emTransacao = false;
      }
    },
    close() {
      sqlite.close();
    },
  };
}

/** Banco em memória já migrado e com o seed aplicado. */
export async function createTestDb(opcoes: { seed?: boolean } = {}): Promise<TestDb> {
  const db = createBetterSqliteDb();
  await prepararBanco(db, opcoes);
  return db;
}
