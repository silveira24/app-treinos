/**
 * @jest-environment node
 */
import { createRepos } from "@/db/repos";
import { EXERCICIOS_SEED, GRUPOS_MUSCULARES, seedExercicios } from "@/db/seed";
import { prepararBanco } from "@/db/setup";
import { createBetterSqliteDb, type TestDb } from "@/db/testing/betterSqliteDb";

describe("seed de exercícios", () => {
  let db: TestDb;
  beforeEach(async () => {
    db = createBetterSqliteDb();
    await prepararBanco(db, { seed: false });
  });
  afterEach(() => db.close());

  it("tem ~30 exercícios cobrindo todos os grupos, sem nomes repetidos", () => {
    expect(EXERCICIOS_SEED.length).toBeGreaterThanOrEqual(28);
    const nomes = EXERCICIOS_SEED.map((e) => e.nome.toLowerCase());
    expect(new Set(nomes).size).toBe(nomes.length);
    const grupos = new Set(EXERCICIOS_SEED.map((e) => e.grupoMuscular));
    for (const g of GRUPOS_MUSCULARES) expect(grupos).toContain(g);
  });

  it("insere tudo na primeira execução", async () => {
    expect(await seedExercicios(db)).toBe(true);
    expect(await createRepos(db).exercicios.contar()).toBe(EXERCICIOS_SEED.length);
  });

  it("é idempotente e não volta exercícios apagados", async () => {
    await seedExercicios(db);
    const repos = createRepos(db);
    const [primeiro] = await repos.exercicios.listar();
    await repos.exercicios.apagar(primeiro.id);

    expect(await seedExercicios(db)).toBe(false);
    await prepararBanco(db); // abrir o app de novo
    expect(await repos.exercicios.contar()).toBe(EXERCICIOS_SEED.length - 1);
  });
});
