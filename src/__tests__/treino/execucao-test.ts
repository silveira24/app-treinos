import {
  chaveSerie,
  letraExercicio,
  ordemDoBloco,
  ordemDoTreino,
  progresso,
  progressoDoBloco,
  proximaDoBloco,
  proximaPendente,
  proximoBlocoPendente,
  rotuloSerie,
  type PassoExecucao,
} from "@/features/treino/execucao";

/** Passos como rótulos "A1", "B1"... para comparar fácil. */
const rotulos = (passos: PassoExecucao[]) => passos.map((p) => rotuloSerie(p.exercicioIndice, p.numero));

const normal = { series: 3, exercicios: [{ id: 10 }] };
const biset = { series: 3, exercicios: [{ id: 20 }, { id: 21 }] };
const triset = { series: 2, exercicios: [{ id: 30 }, { id: 31 }, { id: 32 }] };

describe("ordem de execução", () => {
  it("bloco normal: séries em sequência", () => {
    expect(rotulos(ordemDoBloco(normal))).toEqual(["A1", "A2", "A3"]);
    expect(ordemDoBloco(normal).map((p) => p.treinoBlocoExercicioId)).toEqual([10, 10, 10]);
  });

  it("bi-set: alterna entre os exercícios a cada rodada (A1 → B1, A2 → B2...)", () => {
    expect(rotulos(ordemDoBloco(biset))).toEqual(["A1", "B1", "A2", "B2", "A3", "B3"]);
    expect(ordemDoBloco(biset).map((p) => p.treinoBlocoExercicioId)).toEqual([20, 21, 20, 21, 20, 21]);
  });

  it("tri-set: A1 → B1 → C1, A2 → B2 → C2", () => {
    expect(rotulos(ordemDoBloco(triset))).toEqual(["A1", "B1", "C1", "A2", "B2", "C2"]);
  });

  it("treino: blocos em ordem, cada um com a sua ordem interna e o índice do bloco", () => {
    const ordem = ordemDoTreino([normal, biset]);
    expect(rotulos(ordem)).toEqual(["A1", "A2", "A3", "A1", "B1", "A2", "B2", "A3", "B3"]);
    expect(ordem.map((p) => p.blocoIndice)).toEqual([0, 0, 0, 1, 1, 1, 1, 1, 1]);
  });

  it("bloco sem exercícios ou treino vazio não gera passos", () => {
    expect(ordemDoBloco({ series: 3, exercicios: [] })).toEqual([]);
    expect(ordemDoTreino([])).toEqual([]);
  });
});

describe("próxima série pendente", () => {
  const blocos = [normal, biset];

  it("começa pela primeira série do primeiro bloco", () => {
    expect(proximaPendente(blocos, new Set())).toMatchObject({
      blocoIndice: 0,
      treinoBlocoExercicioId: 10,
      numero: 1,
    });
  });

  it("num composto, depois de A1 vem B1 (e não A2)", () => {
    const feitas = new Set([chaveSerie(10, 1), chaveSerie(10, 2), chaveSerie(10, 3), chaveSerie(20, 1)]);
    expect(proximaPendente(blocos, feitas)).toMatchObject({
      blocoIndice: 1,
      exercicioIndice: 1,
      treinoBlocoExercicioId: 21,
      numero: 1,
    });
  });

  it("pula séries feitas fora de ordem e volta para a primeira pendente", () => {
    const feitas = new Set([chaveSerie(10, 2), chaveSerie(10, 3)]);
    expect(proximaPendente(blocos, feitas)).toMatchObject({ treinoBlocoExercicioId: 10, numero: 1 });
  });

  it("retorna null quando tudo foi feito", () => {
    const feitas = new Set(ordemDoTreino(blocos).map((p) => chaveSerie(p.treinoBlocoExercicioId, p.numero)));
    expect(proximaPendente(blocos, feitas)).toBeNull();
    expect(proximaPendente([], new Set())).toBeNull();
  });

  it("progresso conta feitas e total, ignorando chaves que não estão no treino", () => {
    const feitas = new Set([chaveSerie(10, 1), chaveSerie(21, 2), chaveSerie(99, 1)]);
    expect(progresso(blocos, feitas)).toEqual({ feitas: 2, total: 9 });
  });
});

describe("rótulos", () => {
  it("letra por índice e rótulo da série", () => {
    expect([0, 1, 2].map(letraExercicio)).toEqual(["A", "B", "C"]);
    expect(rotuloSerie(1, 3)).toBe("B3");
    expect(chaveSerie(5, 2)).toBe("5:2");
  });
});

describe("navegação por bloco", () => {
  const b0 = { series: 2, exercicios: [{ id: 1 }] };
  const b1 = { series: 2, exercicios: [{ id: 2 }, { id: 3 }] };
  const b2 = { series: 1, exercicios: [{ id: 4 }] };
  const blocos = [b0, b1, b2];

  it("proximaDoBloco segue a ordem do bloco (alterna no composto) e é null quando completo", () => {
    const feitas = new Set([chaveSerie(2, 1)]);
    const p = proximaDoBloco(b1, 1, feitas)!;
    expect(rotuloSerie(p.exercicioIndice, p.numero)).toBe("B1");
    expect(p.blocoIndice).toBe(1);
    expect(proximaDoBloco(b0, 0, new Set([chaveSerie(1, 1), chaveSerie(1, 2)]))).toBeNull();
  });

  it("progressoDoBloco conta só as séries do bloco", () => {
    const feitas = new Set([chaveSerie(1, 1), chaveSerie(2, 1), chaveSerie(3, 1)]);
    expect(progressoDoBloco(b1, feitas)).toEqual({ feitas: 2, total: 4 });
  });

  it("proximoBlocoPendente vai para o seguinte, volta ao começo e ignora o atual", () => {
    expect(proximoBlocoPendente(blocos, 0, new Set())).toBe(1);
    // Bloco 1 completo: pula para o 2.
    const b1Feito = new Set([chaveSerie(2, 1), chaveSerie(3, 1), chaveSerie(2, 2), chaveSerie(3, 2)]);
    expect(proximoBlocoPendente(blocos, 0, b1Feito)).toBe(2);
    // Do último, volta ao começo (bloco pulado).
    expect(proximoBlocoPendente(blocos, 2, new Set())).toBe(0);
    // Só o atual tem pendências: null.
    const tudoMenosB2 = new Set([...b1Feito, chaveSerie(1, 1), chaveSerie(1, 2)]);
    expect(proximoBlocoPendente(blocos, 2, tudoMenosB2)).toBeNull();
    expect(proximoBlocoPendente([], 0, new Set())).toBeNull();
  });
});
