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

/** Treino iniciado de uma ficha com supino (4 séries) e bi-set rosca + tríceps (3 séries). */
async function montarTreino() {
  const supino = await repos.exercicios.criar({ nome: "Supino", grupoMuscular: "Peito" });
  const rosca = await repos.exercicios.criar({ nome: "Rosca", grupoMuscular: "Bíceps" });
  const triceps = await repos.exercicios.criar({ nome: "Tríceps", grupoMuscular: "Tríceps" });
  const remada = await repos.exercicios.criar({ nome: "Remada", grupoMuscular: "Costas" });
  const ficha = await repos.fichas.criar("Treino A");
  await repos.fichas.adicionarBloco(ficha.id, {
    series: 4,
    descansoSeg: 90,
    exercicios: [{ exercicioId: supino.id, repsMin: 8, repsMax: 12 }],
  });
  await repos.fichas.adicionarBloco(ficha.id, {
    series: 3,
    descansoSeg: 60,
    exercicios: [
      { exercicioId: rosca.id, repsMin: 10, repsMax: 12 },
      { exercicioId: triceps.id, repsMin: 12, repsMax: 15 },
    ],
  });
  const treino = await repos.treinos.iniciarDeFicha(ficha.id, 1000);
  return { ficha, treino, supino, rosca, triceps, remada };
}

async function estrutura(treinoId: number) {
  const t = await repos.treinos.buscarCompleto(treinoId);
  return t!.blocos.map((b) => ({
    ordem: b.ordem,
    series: b.series,
    exercicios: b.exercicios.map((e) => `${e.ordem}:${e.exercicioNome}`),
  }));
}

async function estruturaFicha(fichaId: number) {
  return (await repos.fichas.listarBlocos(fichaId)).map((b) => ({
    series: b.series,
    exercicios: b.exercicios.map((e) => e.exercicioNome),
  }));
}

describe("treinosRepo — alterar o treino do dia", () => {
  it("adiciona bloco no fim (normal e composto) sem mexer na ficha", async () => {
    const { ficha, treino, remada, rosca } = await montarTreino();
    const antes = await estruturaFicha(ficha.id);

    const id = await repos.treinos.adicionarBloco(treino.id, {
      series: 2,
      descansoSeg: 45,
      exercicios: [
        { exercicioId: remada.id, repsMin: 8, repsMax: 10 },
        { exercicioId: rosca.id, repsMin: 10, repsMax: 12 },
      ],
    });

    expect(id).toEqual(expect.any(Number));
    expect(await estrutura(treino.id)).toEqual([
      { ordem: 0, series: 4, exercicios: ["0:Supino"] },
      { ordem: 1, series: 3, exercicios: ["0:Rosca", "1:Tríceps"] },
      { ordem: 2, series: 2, exercicios: ["0:Remada", "1:Rosca"] },
    ]);
    expect(await estruturaFicha(ficha.id)).toEqual(antes);
  });

  it("adiciona bloco num treino vazio e recusa bloco sem exercício", async () => {
    const { remada } = await montarTreino();
    await repos.treinos.finalizar((await repos.treinos.buscarEmAndamento())!.id, 2000);
    const vazio = await repos.treinos.iniciarVazio("Livre", 3000);

    await expect(
      repos.treinos.adicionarBloco(vazio.id, { series: 3, descansoSeg: 60, exercicios: [] }),
    ).rejects.toThrow(/pelo menos um exercício/);
    await repos.treinos.adicionarBloco(vazio.id, {
      series: 3,
      descansoSeg: 60,
      exercicios: [{ exercicioId: remada.id, repsMin: 8, repsMax: 12 }],
    });
    expect(await estrutura(vazio.id)).toEqual([{ ordem: 0, series: 3, exercicios: ["0:Remada"] }]);
  });

  it("desfaz o bloco inteiro se um exercício for inválido (transação)", async () => {
    const { treino, remada } = await montarTreino();
    await expect(
      repos.treinos.adicionarBloco(treino.id, {
        series: 3,
        descansoSeg: 60,
        exercicios: [
          { exercicioId: remada.id, repsMin: 8, repsMax: 12 },
          { exercicioId: 9999, repsMin: 8, repsMax: 12 },
        ],
      }),
    ).rejects.toThrow();
    expect((await estrutura(treino.id)).length).toBe(2);
  });

  it("remove bloco (com séries feitas) e renumera a ordem", async () => {
    const { treino } = await montarTreino();
    const t = (await repos.treinos.buscarCompleto(treino.id))!;
    const supinoTbe = t.blocos[0].exercicios[0];
    await repos.treinos.registrarSerie({
      treinoBlocoExercicioId: supinoTbe.id,
      numero: 1,
      reps: 10,
      cargaKg: 40,
    });

    await repos.treinos.removerBloco(t.blocos[0].id);

    expect(await estrutura(treino.id)).toEqual([
      { ordem: 0, series: 3, exercicios: ["0:Rosca", "1:Tríceps"] },
    ]);
    const n = await db.get<{ n: number }>("SELECT COUNT(*) AS n FROM series");
    expect(n!.n).toBe(0);
    await expect(repos.treinos.removerBloco(t.blocos[0].id)).rejects.toThrow(/não encontrado/);
  });

  it("adiciona e remove exercício do bloco; remover o último remove o bloco", async () => {
    const { ficha, treino, remada } = await montarTreino();
    const antes = await estruturaFicha(ficha.id);
    const t = (await repos.treinos.buscarCompleto(treino.id))!;
    const [blocoSupino, biset] = t.blocos;

    // Supino vira bi-set com remada (só no treino).
    await repos.treinos.adicionarExercicioAoBloco(blocoSupino.id, {
      exercicioId: remada.id,
      repsMin: 8,
      repsMax: 12,
    });
    // Tira a rosca do bi-set: tríceps fica na ordem 0.
    await repos.treinos.removerExercicioDoBloco(biset.exercicios[0].id);
    expect(await estrutura(treino.id)).toEqual([
      { ordem: 0, series: 4, exercicios: ["0:Supino", "1:Remada"] },
      { ordem: 1, series: 3, exercicios: ["0:Tríceps"] },
    ]);

    // Remover o único exercício remove o bloco.
    await repos.treinos.removerExercicioDoBloco(biset.exercicios[1].id);
    expect(await estrutura(treino.id)).toEqual([
      { ordem: 0, series: 4, exercicios: ["0:Supino", "1:Remada"] },
    ]);
    expect(await estruturaFicha(ficha.id)).toEqual(antes);
  });

  it("adiciona e remove séries do bloco; remover apaga a última série registrada", async () => {
    const { ficha, treino } = await montarTreino();
    const t = (await repos.treinos.buscarCompleto(treino.id))!;
    const biset = t.blocos[1];
    const [rosca, triceps] = biset.exercicios;

    expect(await repos.treinos.adicionarSerie(biset.id)).toBe(4);
    for (const numero of [3, 4]) {
      for (const e of [rosca, triceps]) {
        await repos.treinos.registrarSerie({ treinoBlocoExercicioId: e.id, numero, reps: 10, cargaKg: 15 });
      }
    }

    expect(await repos.treinos.removerSerie(biset.id)).toBe(3);
    const depois = (await repos.treinos.buscarCompleto(treino.id))!.blocos[1];
    expect(depois.series).toBe(3);
    expect(depois.exercicios.map((e) => e.series.map((s) => s.numero))).toEqual([[3], [3]]);

    expect(await repos.treinos.removerSerie(biset.id)).toBe(2);
    expect(await repos.treinos.removerSerie(biset.id)).toBe(1);
    await expect(repos.treinos.removerSerie(biset.id)).rejects.toThrow(/pelo menos 1/);
    // A ficha continua com 3 séries no bi-set.
    expect((await estruturaFicha(ficha.id))[1].series).toBe(3);
  });

  it("registrar e apagar série persistem e o treino continua em andamento até finalizar", async () => {
    const { treino } = await montarTreino();
    const tbe = (await repos.treinos.buscarCompleto(treino.id))!.blocos[0].exercicios[0];
    const s = await repos.treinos.registrarSerie({
      treinoBlocoExercicioId: tbe.id,
      numero: 1,
      reps: 8,
      cargaKg: 42.5,
    });
    expect((await repos.treinos.buscarEmAndamento())?.id).toBe(treino.id);

    await repos.treinos.apagarSerie(s.id);
    expect((await repos.treinos.buscarCompleto(treino.id))!.blocos[0].exercicios[0].series).toEqual([]);

    await repos.treinos.finalizar(treino.id, 5000);
    expect(await repos.treinos.buscarEmAndamento()).toBeNull();
    expect((await repos.treinos.buscarPorId(treino.id))!.fim).toBe(5000);
  });
});

describe("treinosRepo — edição do bloco do treino (revisão de UX)", () => {
  it("buscarBloco devolve o bloco com posição, total e séries feitas", async () => {
    const { treino } = await montarTreino();
    const t = (await repos.treinos.buscarCompleto(treino.id))!;
    const r = await repos.treinos.buscarBloco(t.blocos[1].id);
    expect(r).toMatchObject({ treinoId: treino.id, indice: 1, total: 2 });
    expect(r!.bloco.exercicios.map((e) => e.exercicioNome)).toEqual(["Rosca", "Tríceps"]);
    expect(await repos.treinos.buscarBloco(999)).toBeNull();
  });

  it("atualizarBloco muda séries/descanso e apaga registros de séries que deixam de existir", async () => {
    const { ficha, treino } = await montarTreino();
    const fichaAntes = await estruturaFicha(ficha.id);
    const bloco = (await repos.treinos.buscarCompleto(treino.id))!.blocos[0];
    const ex = bloco.exercicios[0].id;
    for (const numero of [1, 2, 3]) {
      await repos.treinos.registrarSerie({ treinoBlocoExercicioId: ex, numero, reps: 10, cargaKg: 20 });
    }
    await repos.treinos.atualizarBloco(bloco.id, { series: 2, descansoSeg: 45 });
    const depois = (await repos.treinos.buscarCompleto(treino.id))!.blocos[0];
    expect([depois.series, depois.descansoSeg]).toEqual([2, 45]);
    expect(depois.exercicios[0].series.map((s) => s.numero)).toEqual([1, 2]);
    await expect(repos.treinos.atualizarBloco(bloco.id, { series: 0, descansoSeg: 45 })).rejects.toThrow();
    expect(await estruturaFicha(ficha.id)).toEqual(fichaAntes);
  });

  it("salvarBloco grava séries, descanso e reps juntos; erro desfaz tudo", async () => {
    const { treino } = await montarTreino();
    const [b1, b2] = (await repos.treinos.buscarCompleto(treino.id))!.blocos;
    await repos.treinos.salvarBloco(b2.id, { series: 4, descansoSeg: 30 }, [
      { id: b2.exercicios[0].id, repsMin: 6, repsMax: 8 },
      { id: b2.exercicios[1].id, repsMin: 15, repsMax: 20 },
    ]);
    let b = (await repos.treinos.buscarBloco(b2.id))!.bloco;
    expect([b.series, b.descansoSeg]).toEqual([4, 30]);
    expect(b.exercicios.map((e) => [e.repsMin, e.repsMax])).toEqual([
      [6, 8],
      [15, 20],
    ]);
    await expect(
      repos.treinos.salvarBloco(b2.id, { series: 1, descansoSeg: 0 }, [
        { id: b1.exercicios[0].id, repsMin: 1, repsMax: 1 },
      ]),
    ).rejects.toThrow(/não é deste bloco/);
    b = (await repos.treinos.buscarBloco(b2.id))!.bloco;
    expect([b.series, b.descansoSeg]).toEqual([4, 30]);
  });

  it("atualizarExercicioDoBloco muda só o treino", async () => {
    const { ficha, treino } = await montarTreino();
    const ex = (await repos.treinos.buscarCompleto(treino.id))!.blocos[0].exercicios[0];
    await repos.treinos.atualizarExercicioDoBloco(ex.id, { repsMin: 3, repsMax: 5 });
    const depois = (await repos.treinos.buscarCompleto(treino.id))!.blocos[0].exercicios[0];
    expect([depois.repsMin, depois.repsMax]).toEqual([3, 5]);
    expect((await repos.fichas.listarBlocos(ficha.id))[0].exercicios[0].repsMin).toBe(8);
    await expect(repos.treinos.atualizarExercicioDoBloco(999, { repsMin: 1, repsMax: 2 })).rejects.toThrow();
  });

  it("moverBloco e moverExercicioNoBloco trocam com o vizinho e mantêm a ordem contígua", async () => {
    const { treino } = await montarTreino();
    const [b1, b2] = (await repos.treinos.buscarCompleto(treino.id))!.blocos;
    await repos.treinos.moverBloco(b2.id, -1);
    await repos.treinos.moverExercicioNoBloco(b2.exercicios[1].id, -1);
    expect(await estrutura(treino.id)).toEqual([
      { ordem: 0, series: 3, exercicios: ["0:Tríceps", "1:Rosca"] },
      { ordem: 1, series: 4, exercicios: ["0:Supino"] },
    ]);
    await expect(repos.treinos.moverBloco(b1.id, 1)).rejects.toThrow(RangeError);
    await expect(repos.treinos.moverExercicioNoBloco(b2.exercicios[1].id, -1)).rejects.toThrow(RangeError);
  });
});
