import type { Db } from "./types";

/**
 * Migrações do schema, em ordem. A versão aplicada fica em `PRAGMA user_version`.
 *
 * Regras:
 * - Nunca edite uma migração já publicada: crie uma nova com `version` seguinte.
 * - Cada migração roda numa transação junto com a atualização de `user_version`.
 *
 * Convenções do schema:
 * - Ids: `INTEGER PRIMARY KEY` (rowid do SQLite).
 * - Datas: INTEGER com epoch em milissegundos (`Date.now()`).
 * - Colunas em snake_case; os repositórios convertem para camelCase.
 */
export type Migration = { version: number; name: string; up: string };

export const migrations: Migration[] = [
  {
    version: 1,
    name: "schema inicial",
    up: `
      CREATE TABLE app_meta (
        chave TEXT PRIMARY KEY,
        valor TEXT NOT NULL
      );

      CREATE TABLE exercicios (
        id INTEGER PRIMARY KEY,
        nome TEXT NOT NULL UNIQUE COLLATE NOCASE CHECK (length(trim(nome)) > 0),
        grupo_muscular TEXT NOT NULL CHECK (length(trim(grupo_muscular)) > 0)
      );

      CREATE TABLE fichas (
        id INTEGER PRIMARY KEY,
        nome TEXT NOT NULL CHECK (length(trim(nome)) > 0)
      );

      CREATE TABLE ficha_blocos (
        id INTEGER PRIMARY KEY,
        ficha_id INTEGER NOT NULL REFERENCES fichas(id) ON DELETE CASCADE,
        ordem INTEGER NOT NULL CHECK (ordem >= 0),
        series INTEGER NOT NULL CHECK (series >= 1),
        descanso_seg INTEGER NOT NULL CHECK (descanso_seg >= 0)
      );
      CREATE INDEX idx_ficha_blocos_ficha ON ficha_blocos(ficha_id, ordem);

      CREATE TABLE ficha_bloco_exercicios (
        id INTEGER PRIMARY KEY,
        ficha_bloco_id INTEGER NOT NULL REFERENCES ficha_blocos(id) ON DELETE CASCADE,
        exercicio_id INTEGER NOT NULL REFERENCES exercicios(id) ON DELETE RESTRICT,
        ordem INTEGER NOT NULL CHECK (ordem >= 0),
        reps_min INTEGER NOT NULL CHECK (reps_min >= 1),
        reps_max INTEGER NOT NULL CHECK (reps_max >= reps_min)
      );
      CREATE INDEX idx_ficha_bloco_exercicios_bloco ON ficha_bloco_exercicios(ficha_bloco_id, ordem);
      CREATE INDEX idx_ficha_bloco_exercicios_exercicio ON ficha_bloco_exercicios(exercicio_id);

      CREATE TABLE treinos (
        id INTEGER PRIMARY KEY,
        ficha_id INTEGER REFERENCES fichas(id) ON DELETE SET NULL,
        nome TEXT NOT NULL CHECK (length(trim(nome)) > 0),
        inicio INTEGER NOT NULL,
        fim INTEGER CHECK (fim IS NULL OR fim >= inicio)
      );
      CREATE INDEX idx_treinos_fim ON treinos(fim);
      CREATE INDEX idx_treinos_ficha ON treinos(ficha_id);
      -- No máximo um treino em andamento (fim nulo) por vez.
      CREATE UNIQUE INDEX ux_treinos_em_andamento ON treinos(ifnull(fim, 0)) WHERE fim IS NULL;

      CREATE TABLE treino_blocos (
        id INTEGER PRIMARY KEY,
        treino_id INTEGER NOT NULL REFERENCES treinos(id) ON DELETE CASCADE,
        ordem INTEGER NOT NULL CHECK (ordem >= 0),
        series INTEGER NOT NULL CHECK (series >= 1),
        descanso_seg INTEGER NOT NULL CHECK (descanso_seg >= 0)
      );
      CREATE INDEX idx_treino_blocos_treino ON treino_blocos(treino_id, ordem);

      CREATE TABLE treino_bloco_exercicios (
        id INTEGER PRIMARY KEY,
        treino_bloco_id INTEGER NOT NULL REFERENCES treino_blocos(id) ON DELETE CASCADE,
        exercicio_id INTEGER NOT NULL REFERENCES exercicios(id) ON DELETE RESTRICT,
        ordem INTEGER NOT NULL CHECK (ordem >= 0),
        reps_min INTEGER NOT NULL CHECK (reps_min >= 1),
        reps_max INTEGER NOT NULL CHECK (reps_max >= reps_min)
      );
      CREATE INDEX idx_treino_bloco_exercicios_bloco ON treino_bloco_exercicios(treino_bloco_id, ordem);
      CREATE INDEX idx_treino_bloco_exercicios_exercicio ON treino_bloco_exercicios(exercicio_id);

      CREATE TABLE series (
        id INTEGER PRIMARY KEY,
        treino_bloco_exercicio_id INTEGER NOT NULL
          REFERENCES treino_bloco_exercicios(id) ON DELETE CASCADE,
        numero INTEGER NOT NULL CHECK (numero >= 1),
        reps INTEGER NOT NULL CHECK (reps >= 0),
        carga_kg REAL NOT NULL CHECK (carga_kg >= 0),
        feita_em INTEGER NOT NULL
      );
      CREATE UNIQUE INDEX ux_series_exercicio_numero ON series(treino_bloco_exercicio_id, numero);
    `,
  },
];

export const LATEST_VERSION = migrations[migrations.length - 1]?.version ?? 0;

export async function getSchemaVersion(db: Db): Promise<number> {
  const row = await db.get<{ user_version: number }>("PRAGMA user_version");
  return row?.user_version ?? 0;
}

/**
 * Aplica as migrações pendentes. Rodar de novo num banco atualizado não faz nada.
 * @returns a versão final do schema.
 */
export async function migrate(db: Db, lista: Migration[] = migrations): Promise<number> {
  let atual = await getSchemaVersion(db);
  const ultima = lista[lista.length - 1]?.version ?? 0;
  if (atual > ultima) {
    throw new Error(`Banco na versão ${atual}, mais nova que a do app (${ultima}).`);
  }
  for (const m of lista) {
    if (m.version <= atual) continue;
    await db.transaction(async () => {
      await db.exec(m.up);
      // PRAGMA não aceita parâmetro; version é número vindo do código.
      await db.exec(`PRAGMA user_version = ${Math.trunc(m.version)}`);
    });
    atual = m.version;
  }
  return atual;
}
