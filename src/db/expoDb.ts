import type { SQLiteDatabase } from "expo-sqlite";

import type { Db } from "./types";

/** Adapta um `SQLiteDatabase` do expo-sqlite para a interface `Db`. */
export function createExpoDb(sqlite: SQLiteDatabase): Db {
  let emTransacao = false;

  return {
    async run(sql, params = []) {
      const r = await sqlite.runAsync(sql, params);
      return { changes: r.changes, lastInsertRowId: r.lastInsertRowId };
    },
    all<T>(sql: string, params: (string | number | null)[] = []) {
      return sqlite.getAllAsync<T>(sql, params);
    },
    get<T>(sql: string, params: (string | number | null)[] = []) {
      return sqlite.getFirstAsync<T>(sql, params);
    },
    exec(sql) {
      return sqlite.execAsync(sql);
    },
    async transaction<T>(fn: () => Promise<T>): Promise<T> {
      if (emTransacao) return fn();
      emTransacao = true;
      try {
        let resultado!: T;
        await sqlite.withTransactionAsync(async () => {
          resultado = await fn();
        });
        return resultado;
      } finally {
        emTransacao = false;
      }
    },
  };
}
