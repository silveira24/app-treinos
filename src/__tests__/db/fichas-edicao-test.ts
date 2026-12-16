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

async function contar(tabela: string): Promise<number> {
  const r = await db.get<{ n: number }>(`SELECT COUNT(*) AS n FROM ${tabela}`);
  return r!.n;
}

/** Ficha com 3 blocos normais: A, B, C (nesta ordem). */
async function montar() {
  const ex: Record<string, number> = {};
  for (const nome of ["A", "B", "C", "D"]) {
    ex[nome] = (await repos.exercicios.criar({ nome, grupoMuscular: "G" })).id;
  }
  const ficha = await repos.fichas.criar("F");
  const blocos: number[] = [];
  for (const [i, nome] of ["A", "B", "C"].entries()) {
    blocos.push(
      await repos.fichas.adicionarBloco(ficha.id, {
        series: i + 2,
        descansoSeg: 60 + i,
        exercicios: [{ exercicioId: ex[nome], repsMin: 8, repsMax: 12 }],
      }),
    );
  }
  return { fichaId: ficha.id, ex, blocos };
}

/** Estrutura resumida: nomes dos exercícios por bloco, na ordem. */
async function estrutura(fichaId: number): Promise<string[][]> {
  const blocos = await repos.fichas.listarBlocos(fichaId);
  return blocos.map((b) => b.exercicios.map((e) => e.exercicioNome));
}

/** Confere que `ordem` de blocos e de exercícios é 0, 1, 2... */
async function esperarOrdemContigua(fichaId: number) {
  const blocos = await repos.fichas.listarBlocos(fichaId);
  expect(blocos.map((b) => b.ordem)).toEqual(blocos.map((_, i) => i));
  for (const b of blocos) {
    expect(b.exercicios.map((e) => e.ordem)).toEqual(b.exercicios.map((_, i) => i));
  }
}

describe("fichasRepo — edição de blocos", () => {
  it("atualiza séries e descanso do bloco", async () => {
    const { fichaId, blocos } = await montar();
    await repos.fichas.atualizarBloco(blocos[1], { series: 5, descansoSeg: 120 });
    const b = (await repos.fichas.listarBlocos(fichaId))[1];
    expect([b.series, b.descansoSeg]).toEqual([5, 120]);
    await expect(repos.fichas.atualizarBloco(blocos[1], { series: 0, descansoSeg: 60 })).rejects.toThrow();
    await expect(repos.fichas.atualizarBloco(9999, { series: 3, descansoSeg: 60 })).rejects.toThrow(
      /não encontrado/,
    );
  });

  it("move blocos para cima e para baixo, mantendo ordem contígua", async () => {
    const { fichaId, blocos } = await montar();
    await repos.fichas.moverBloco(blocos[2], -1);
    expect(await estrutura(fichaId)).toEqual([["A"], ["C"], ["B"]]);
    await repos.fichas.moverBloco(blocos[0], 1);
    expect(await estrutura(fichaId)).toEqual([["C"], ["A"], ["B"]]);
    await esperarOrdemContigua(fichaId);
  });

  it("não move além das pontas (e não altera nada)", async () => {
    const { fichaId, blocos } = await montar();
    await expect(repos.fichas.moverBloco(blocos[0], -1)).rejects.toThrow(RangeError);
    await expect(repos.fichas.moverBloco(blocos[2], 1)).rejects.toThrow(RangeError);
    expect(await estrutura(fichaId)).toEqual([["A"], ["B"], ["C"]]);
  });

  it("remover bloco renumera os seguintes e apaga os exercícios (CASCADE)", async () => {
    const { fichaId, blocos } = await montar();
    await repos.fichas.removerBloco(blocos[0]);
    expect(await estrutura(fichaId)).toEqual([["B"], ["C"]]);
    expect(await contar("ficha_bloco_exercicios")).toBe(2);
    await esperarOrdemContigua(fichaId);
    // novo bloco entra no fim, sem buraco na ordem
    await repos.fichas.adicionarBloco(fichaId, {
      series: 3,
      descansoSeg: 60,
      exercicios: [{ exercicioId: (await repos.exercicios.listar())[0].id, repsMin: 8, repsMax: 12 }],
    });
    await esperarOrdemContigua(fichaId);
  });
});

describe("fichasRepo — exercícios do bloco", () => {
  it("adiciona exercício ao fim do bloco (vira composto)", async () => {
    const { fichaId, ex, blocos } = await montar();
    const id = await repos.fichas.adicionarExercicioAoBloco(blocos[0], {
      exercicioId: ex.D,
      repsMin: 10,
      repsMax: 15,
    });
    const b = (await repos.fichas.listarBlocos(fichaId))[0];
    expect(b.exercicios.map((e) => [e.id, e.exercicioNome, e.repsMin, e.repsMax])).toEqual([
      [expect.any(Number), "A", 8, 12],
      [id, "D", 10, 15],
    ]);
    await esperarOrdemContigua(fichaId);
  });

  it("valida a faixa de reps (mín ≥ 1, máx ≥ mín)", async () => {
    const { fichaId, ex, blocos } = await montar();
    const exId = (await repos.fichas.listarBlocos(fichaId))[0].exercicios[0].id;
    await repos.fichas.atualizarExercicioDoBloco(exId, { repsMin: 6, repsMax: 6 });
    expect((await repos.fichas.listarBlocos(fichaId))[0].exercicios[0]).toMatchObject({
      repsMin: 6,
      repsMax: 6,
    });
    await expect(repos.fichas.atualizarExercicioDoBloco(exId, { repsMin: 0, repsMax: 5 })).rejects.toThrow();
    await expect(repos.fichas.atualizarExercicioDoBloco(exId, { repsMin: 10, repsMax: 8 })).rejects.toThrow();
    await expect(
      repos.fichas.adicionarExercicioAoBloco(blocos[0], { exercicioId: ex.D, repsMin: 12, repsMax: 8 }),
    ).rejects.toThrow();
    expect(await contar("ficha_bloco_exercicios")).toBe(3);
  });

  it("move exercícios dentro do bloco", async () => {
    const { fichaId, ex, blocos } = await montar();
    await repos.fichas.adicionarExercicioAoBloco(blocos[0], { exercicioId: ex.D, repsMin: 8, repsMax: 12 });
    const [a, d] = (await repos.fichas.listarBlocos(fichaId))[0].exercicios;
    await repos.fichas.moverExercicioNoBloco(d.id, -1);
    expect((await estrutura(fichaId))[0]).toEqual(["D", "A"]);
    await expect(repos.fichas.moverExercicioNoBloco(a.id, 1)).rejects.toThrow(RangeError);
    await esperarOrdemContigua(fichaId);
  });

  it("remove exercício do composto e renumera; remover o último apaga o bloco", async () => {
    const { fichaId, ex, blocos } = await montar();
    await repos.fichas.adicionarExercicioAoBloco(blocos[1], { exercicioId: ex.D, repsMin: 8, repsMax: 12 });
    await repos.fichas.adicionarExercicioAoBloco(blocos[1], { exercicioId: ex.A, repsMin: 8, repsMax: 12 });
    const d = (await repos.fichas.listarBlocos(fichaId))[1].exercicios[1];
    await repos.fichas.removerExercicioDoBloco(d.id);
    expect(await estrutura(fichaId)).toEqual([["A"], ["B", "A"], ["C"]]);
    await esperarOrdemContigua(fichaId);

    const unico = (await repos.fichas.listarBlocos(fichaId))[0].exercicios[0];
    await repos.fichas.removerExercicioDoBloco(unico.id);
    expect(await estrutura(fichaId)).toEqual([["B", "A"], ["C"]]);
    expect(await contar("ficha_blocos")).toBe(2);
    await esperarOrdemContigua(fichaId);
  });
});

describe("fichasRepo — agrupar e desagrupar", () => {
  it("agrupa com o próximo: vira composto com séries/descanso do primeiro", async () => {
    const { fichaId, blocos } = await montar();
    await repos.fichas.agruparComProximo(blocos[0]);
    const lista = await repos.fichas.listarBlocos(fichaId);
    expect(await estrutura(fichaId)).toEqual([["A", "B"], ["C"]]);
    expect(lista[0]).toMatchObject({ id: blocos[0], series: 2, descansoSeg: 60 });
    await esperarOrdemContigua(fichaId);

    await repos.fichas.agruparComProximo(blocos[0]);
    expect(await estrutura(fichaId)).toEqual([["A", "B", "C"]]);
    expect(await contar("ficha_blocos")).toBe(1);
    await esperarOrdemContigua(fichaId);
  });

  it("não agrupa o último bloco", async () => {
    const { fichaId, blocos } = await montar();
    await expect(repos.fichas.agruparComProximo(blocos[2])).rejects.toThrow(/seguinte/);
    expect(await estrutura(fichaId)).toEqual([["A"], ["B"], ["C"]]);
  });

  it("desagrupa exercício num bloco próprio logo depois, com as mesmas séries/descanso", async () => {
    const { fichaId, blocos } = await montar();
    await repos.fichas.agruparComProximo(blocos[0]);
    await repos.fichas.agruparComProximo(blocos[0]); // [A, B, C]
    await repos.fichas.atualizarBloco(blocos[0], { series: 4, descansoSeg: 75 });
    const b = (await repos.fichas.listarBlocos(fichaId))[0].exercicios[1];

    const novoId = await repos.fichas.desagruparExercicio(b.id);
    expect(await estrutura(fichaId)).toEqual([["A", "C"], ["B"]]);
    const lista = await repos.fichas.listarBlocos(fichaId);
    expect(lista[1]).toMatchObject({ id: novoId, series: 4, descansoSeg: 75 });
    expect(lista[1].exercicios[0]).toMatchObject({ id: b.id, repsMin: 8, repsMax: 12 });
    await esperarOrdemContigua(fichaId);
  });

  it("desagrupa no meio da ficha sem bagunçar os outros blocos", async () => {
    const { fichaId, blocos } = await montar();
    await repos.fichas.agruparComProximo(blocos[1]); // [A], [B, C]
    const ex = (await repos.fichas.listarBlocos(fichaId))[1].exercicios;
    await repos.fichas.desagruparExercicio(ex[0].id);
    expect(await estrutura(fichaId)).toEqual([["A"], ["C"], ["B"]]);
    await esperarOrdemContigua(fichaId);
  });

  it("não desagrupa bloco de um exercício só", async () => {
    const { fichaId } = await montar();
    const unico = (await repos.fichas.listarBlocos(fichaId))[0].exercicios[0];
    await expect(repos.fichas.desagruparExercicio(unico.id)).rejects.toThrow(/composto/);
    expect(await contar("ficha_blocos")).toBe(3);
  });

  it("apagar ficha editada apaga tudo (CASCADE)", async () => {
    const { fichaId, blocos } = await montar();
    await repos.fichas.agruparComProximo(blocos[0]);
    await repos.fichas.apagar(fichaId);
    expect(await contar("ficha_blocos")).toBe(0);
    expect(await contar("ficha_bloco_exercicios")).toBe(0);
  });
});

describe("fichasRepo — revisão de UX (cartões, arrastar, salvar bloco)", () => {
  it("reordenarBlocos grava a ordem 0..n-1 numa transação", async () => {
    const { fichaId, blocos } = await montar();
    const [a, b, c] = blocos;
    await repos.fichas.reordenarBlocos(fichaId, [c, a, b]);
    expect(await estrutura(fichaId)).toEqual([["C"], ["A"], ["B"]]);
    await esperarOrdemContigua(fichaId);
  });

  it("reordenarBlocos recusa lista que não bate com os blocos da ficha (sem mudar nada)", async () => {
    const { fichaId, blocos } = await montar();
    const [a, , c] = blocos;
    await expect(repos.fichas.reordenarBlocos(fichaId, [c, a])).rejects.toThrow(/não corresponde/);
    await expect(repos.fichas.reordenarBlocos(fichaId, [c, a, a])).rejects.toThrow(/não corresponde/);
    await expect(repos.fichas.reordenarBlocos(fichaId, [c, a, 999])).rejects.toThrow(/não corresponde/);
    expect(await estrutura(fichaId)).toEqual([["A"], ["B"], ["C"]]);
  });

  it("listarComResumo traz o tamanho de cada bloco na ordem", async () => {
    const { fichaId, ex, blocos } = await montar();
    await repos.fichas.adicionarExercicioAoBloco(blocos[1], { exercicioId: ex.D, repsMin: 8, repsMax: 12 });
    await repos.fichas.criar("Vazia");
    const lista = await repos.fichas.listarComResumo();
    expect(lista).toEqual([
      { id: fichaId, nome: "F", tamanhosBlocos: [1, 2, 1] },
      { id: expect.any(Number), nome: "Vazia", tamanhosBlocos: [] },
    ]);
  });

  it("buscarBloco devolve o bloco com posição e total; null se não existe", async () => {
    const { fichaId, blocos } = await montar();
    const r = await repos.fichas.buscarBloco(blocos[1]);
    expect(r).toMatchObject({ fichaId, indice: 1, total: 3, bloco: { id: blocos[1], series: 3 } });
    expect(r!.bloco.exercicios.map((e) => e.exercicioNome)).toEqual(["B"]);
    expect(await repos.fichas.buscarBloco(999)).toBeNull();
  });

  it("salvarBloco grava séries, descanso e reps juntos; erro desfaz tudo", async () => {
    const { blocos } = await montar();
    const ex = (await repos.fichas.buscarBloco(blocos[0]))!.bloco.exercicios[0];
    await repos.fichas.salvarBloco(blocos[0], { series: 5, descansoSeg: 120 }, [
      { id: ex.id, repsMin: 6, repsMax: 8 },
    ]);
    let b = (await repos.fichas.buscarBloco(blocos[0]))!.bloco;
    expect([b.series, b.descansoSeg, b.exercicios[0].repsMin, b.exercicios[0].repsMax]).toEqual([
      5, 120, 6, 8,
    ]);

    // Exercício de outro bloco: nada muda.
    const outro = (await repos.fichas.buscarBloco(blocos[1]))!.bloco.exercicios[0];
    await expect(
      repos.fichas.salvarBloco(blocos[0], { series: 2, descansoSeg: 30 }, [
        { id: outro.id, repsMin: 1, repsMax: 2 },
      ]),
    ).rejects.toThrow(/não é deste bloco/);
    b = (await repos.fichas.buscarBloco(blocos[0]))!.bloco;
    expect([b.series, b.descansoSeg]).toEqual([5, 120]);
  });
});
