/**
 * @jest-environment node
 */
import { createBetterSqliteDb, type TestDb } from "@/db/testing/betterSqliteDb";
import { getSchemaVersion, LATEST_VERSION, migrate, type Migration } from "@/db/migrations";

const TABELAS = [
  "app_meta",
  "exercicios",
  "fichas",
  "ficha_blocos",
  "ficha_bloco_exercicios",
  "treinos",
  "treino_blocos",
  "treino_bloco_exercicios",
  "series",
];

describe("migrações", () => {
  let db: TestDb;
  beforeEach(() => {
    db = createBetterSqliteDb();
  });
  afterEach(() => db.close());

  it("leva o banco vazio até a versão atual", async () => {
    expect(await getSchemaVersion(db)).toBe(0);
    expect(await migrate(db)).toBe(LATEST_VERSION);
    expect(await getSchemaVersion(db)).toBe(LATEST_VERSION);

    const tabelas = await db.all<{ name: string }>(
      "SELECT name FROM sqlite_master WHERE type = 'table'",
    );
    expect(tabelas.map((t) => t.name)).toEqual(expect.arrayContaining(TABELAS));

    const indices = (
      await db.all<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'index'")
    ).map((i) => i.name);
    expect(indices).toEqual(
      expect.arrayContaining([
        "ux_series_exercicio_numero",
        "idx_treino_bloco_exercicios_exercicio",
        "idx_treinos_fim",
        "ux_treinos_em_andamento",
        "idx_ficha_blocos_ficha",
      ]),
    );
  });

  it("rodar de novo não faz nada", async () => {
    await migrate(db);
    await db.run("INSERT INTO fichas (nome) VALUES ('A')");
    expect(await migrate(db)).toBe(LATEST_VERSION);
    expect(await db.get<{ n: number }>("SELECT COUNT(*) AS n FROM fichas")).toEqual({ n: 1 });
  });

  it("chaves estrangeiras estão ligadas", async () => {
    await migrate(db);
    expect(await db.get("PRAGMA foreign_keys")).toEqual({ foreign_keys: 1 });
    await expect(
      db.run("INSERT INTO ficha_blocos (ficha_id, ordem, series, descanso_seg) VALUES (999, 0, 3, 60)"),
    ).rejects.toThrow(/FOREIGN KEY/);
  });

  it("aplica só as pendentes e desfaz migração que falha", async () => {
    const lista: Migration[] = [
      { version: 1, name: "a", up: "CREATE TABLE a (x INTEGER);" },
      { version: 2, name: "b", up: "CREATE TABLE b (x INTEGER); INSERT INTO nada VALUES (1);" },
    ];
    await expect(migrate(db, lista)).rejects.toThrow();
    expect(await getSchemaVersion(db)).toBe(1);
    expect(await db.get("SELECT name FROM sqlite_master WHERE name = 'b'")).toBeNull();

    lista[1] = { version: 2, name: "b", up: "CREATE TABLE b (x INTEGER);" };
    expect(await migrate(db, lista)).toBe(2);
  });

  it("recusa banco mais novo que o app", async () => {
    await db.exec("PRAGMA user_version = 99");
    await expect(migrate(db)).rejects.toThrow(/mais nova/);
  });

  it("valida CHECKs (reps_max >= reps_min, fim >= inicio)", async () => {
    await migrate(db);
    await db.run("INSERT INTO exercicios (nome, grupo_muscular) VALUES ('X', 'Peito')");
    await db.run("INSERT INTO fichas (nome) VALUES ('F')");
    await db.run("INSERT INTO ficha_blocos (ficha_id, ordem, series, descanso_seg) VALUES (1, 0, 3, 60)");
    await expect(
      db.run(
        "INSERT INTO ficha_bloco_exercicios (ficha_bloco_id, exercicio_id, ordem, reps_min, reps_max) VALUES (1, 1, 0, 12, 8)",
      ),
    ).rejects.toThrow(/CHECK/);
    await expect(
      db.run("INSERT INTO treinos (nome, inicio, fim) VALUES ('T', 100, 50)"),
    ).rejects.toThrow(/CHECK/);
  });
});
