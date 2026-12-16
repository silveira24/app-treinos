/**
 * @jest-environment node
 */
import { createRepos, type Repos } from "@/db/repos";
import { createTestDb, type TestDb } from "@/db/testing/betterSqliteDb";

let db: TestDb;
let repos: Repos;

beforeEach(async () => {
  db = await createTestDb({ seed: false });
  repos = createRepos(db);
});
afterEach(() => db.close());

const MIN = 60_000;

/** Ficha com supino (2 séries) e bi-set rosca + tríceps (2 séries). */
async function montarFicha() {
  const supino = await repos.exercicios.criar({ nome: "Supino", grupoMuscular: "Peito" });
  const rosca = await repos.exercicios.criar({ nome: "Rosca", grupoMuscular: "Bíceps" });
  const triceps = await repos.exercicios.criar({ nome: "Tríceps", grupoMuscular: "Tríceps" });
  const ficha = await repos.fichas.criar("Treino A");
  await repos.fichas.adicionarBloco(ficha.id, {
    series: 2,
    descansoSeg: 90,
    exercicios: [{ exercicioId: supino.id, repsMin: 8, repsMax: 12 }],
  });
  await repos.fichas.adicionarBloco(ficha.id, {
    series: 2,
    descansoSeg: 60,
    exercicios: [
      { exercicioId: rosca.id, repsMin: 10, repsMax: 12 },
      { exercicioId: triceps.id, repsMin: 12, repsMax: 15 },
    ],
  });
  return ficha;
}

/** Registra séries `[reps, carga]` em cada exercício (na ordem dos blocos/exercícios). */
async function registrar(treinoId: number, porExercicio: [number, number][][]) {
  const completo = (await repos.treinos.buscarCompleto(treinoId))!;
  const exs = completo.blocos.flatMap((b) => b.exercicios);
  for (const [i, series] of porExercicio.entries()) {
    for (const [n, [reps, cargaKg]] of series.entries()) {
      await repos.treinos.registrarSerie({ treinoBlocoExercicioId: exs[i].id, numero: n + 1, reps, cargaKg });
    }
  }
}

describe("treinos.listarHistorico", () => {
  it("agrega volume (Σ reps × carga), nº de séries e duração", async () => {
    const ficha = await montarFicha();
    const t = await repos.treinos.iniciarDeFicha(ficha.id, 1_000);
    await registrar(t.id, [
      [
        [10, 40],
        [8, 42.5],
      ],
      [[12, 10]],
      [[15, 7.5]],
    ]);
    await repos.treinos.finalizar(t.id, 1_000 + 65 * MIN);

    expect(await repos.treinos.listarHistorico()).toEqual([
      {
        id: t.id,
        nome: "Treino A",
        fichaId: ficha.id,
        inicio: 1_000,
        fim: 1_000 + 65 * MIN,
        duracaoMs: 65 * MIN,
        volumeKg: 400 + 340 + 120 + 112.5,
        totalSeries: 4,
      },
    ]);
  });

  it("ignora o treino em andamento", async () => {
    const ficha = await montarFicha();
    const t = await repos.treinos.iniciarDeFicha(ficha.id, 1_000);
    await registrar(t.id, [[[10, 40]]]);
    expect(await repos.treinos.listarHistorico()).toEqual([]);
  });

  it("treino sem séries (ou sem blocos) aparece com volume 0", async () => {
    const ficha = await montarFicha();
    const comBlocos = await repos.treinos.iniciarDeFicha(ficha.id, 1_000);
    await repos.treinos.finalizar(comBlocos.id, 2_000);
    const vazio = await repos.treinos.iniciarVazio("Livre", 3_000);
    await repos.treinos.finalizar(vazio.id, 4_000);

    const lista = await repos.treinos.listarHistorico();
    expect(lista.map((i) => [i.nome, i.fichaId, i.volumeKg, i.totalSeries])).toEqual([
      ["Livre", null, 0, 0],
      ["Treino A", ficha.id, 0, 0],
    ]);
  });

  it("ordena do mais recente para o mais antigo (pelo início)", async () => {
    for (const [nome, inicio] of [
      ["Segundo", 20_000],
      ["Primeiro", 10_000],
      ["Terceiro", 30_000],
    ] as const) {
      const t = await repos.treinos.iniciarVazio(nome, inicio);
      await repos.treinos.finalizar(t.id, inicio + MIN);
    }
    expect((await repos.treinos.listarHistorico()).map((i) => i.nome)).toEqual([
      "Terceiro",
      "Segundo",
      "Primeiro",
    ]);
  });

  it("não mistura séries de treinos diferentes", async () => {
    const ficha = await montarFicha();
    const a = await repos.treinos.iniciarDeFicha(ficha.id, 1_000);
    await registrar(a.id, [[[10, 10]]]);
    await repos.treinos.finalizar(a.id, 2_000);
    const b = await repos.treinos.iniciarDeFicha(ficha.id, 3_000);
    await registrar(b.id, [[[5, 20]], [[1, 1]]]);
    await repos.treinos.finalizar(b.id, 4_000);

    const lista = await repos.treinos.listarHistorico();
    expect(lista.map((i) => [i.id, i.volumeKg, i.totalSeries])).toEqual([
      [b.id, 101, 2],
      [a.id, 100, 1],
    ]);
  });

  it("apagar remove o treino do histórico", async () => {
    const t = await repos.treinos.iniciarVazio("Some", 1_000);
    await repos.treinos.finalizar(t.id, 2_000);
    await repos.treinos.apagar(t.id);
    expect(await repos.treinos.listarHistorico()).toEqual([]);
  });
});
