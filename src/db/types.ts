/**
 * Interface mínima de banco de dados.
 *
 * Repositórios, migrações e seed dependem só desta interface (inversão de
 * dependência). No app ela é implementada com expo-sqlite (`expoDb.ts`);
 * nos testes, com better-sqlite3 em memória (`testing/betterSqliteDb.ts`).
 */

/** Valores aceitos como parâmetro de consulta (`?`). */
export type SqlValue = string | number | null;

export type RunResult = {
  /** Linhas afetadas. */
  changes: number;
  /** Id da última linha inserida. */
  lastInsertRowId: number;
};

export interface Db {
  /** Executa um comando (INSERT/UPDATE/DELETE) com parâmetros. */
  run(sql: string, params?: SqlValue[]): Promise<RunResult>;
  /** Retorna todas as linhas da consulta. */
  all<T>(sql: string, params?: SqlValue[]): Promise<T[]>;
  /** Retorna a primeira linha da consulta, ou `null`. */
  get<T>(sql: string, params?: SqlValue[]): Promise<T | null>;
  /** Executa um ou mais comandos sem parâmetros (DDL, PRAGMA). */
  exec(sql: string): Promise<void>;
  /**
   * Executa `fn` numa transação: COMMIT se resolver, ROLLBACK se rejeitar.
   * Chamadas aninhadas reaproveitam a transação externa.
   */
  transaction<T>(fn: () => Promise<T>): Promise<T>;
}
