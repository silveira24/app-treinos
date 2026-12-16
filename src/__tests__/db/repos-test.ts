/**
 * @jest-environment node
 */
import { createRepos, TreinoEmAndamentoError, type Repos } from "@/db/repos";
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

/** Ficha com um bloco normal (supino) e um bi-set (rosca + tríceps). */
async function montarFicha() {
  const supino = await repos.exercicios.criar({ nome: "Supino", grupoMuscular: "Peito" });
  const rosca = await repos.exercicios.criar({ nome: "Rosca", grupoMuscular: "Bíceps" });
  const triceps = await repos.exercicios.criar({ nome: "Tríceps corda", grupoMuscular: "Tríceps" });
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
  return { ficha, supino, rosca, triceps };
}

describe("exerciciosRepo", () => {
  it("faz CRUD e conta", async () => {
    const e = await repos.exercicios.criar({ nome: "  Supino  ", grupoMuscular: "Peito" });
    expect(e).toEqual({ id: expect.any(Number), nome: "Supino", grupoMuscular: "Peito" });
    expect(await repos.exercicios.contar()).toBe(1);

    await repos.exercicios.atualizar(e.id, { nome: "Supino reto", grupoMuscular: "Peito" });
    expect(await repos.exercicios.buscarPorId(e.id)).toMatchObject({ nome: "Supino reto" });

    await repos.exercicios.criar({ nome: "Agachamento", grupoMuscular: "Quadríceps" });
    expect((await repos.exercicios.listar()).map((x) => x.nome)).toEqual([
      "Supino reto",
      "Agachamento",
    ]);

    await repos.exercicios.apagar(e.id);
    expect(await repos.exercicios.buscarPorId(e.id)).toBeNull();
    expect(await repos.exercicios.contar()).toBe(1);
  });

  it("não aceita nome repetido (ignorando maiúsculas)", async () => {
    await repos.exercicios.criar({ nome: "Supino", grupoMuscular: "Peito" });
    await expect(repos.exercicios.criar({ nome: "supino", grupoMuscular: "Peito" })).rejects.toThrow(
      /UNIQUE/,
    );
  });

  it("protege exercício usado em ficha ou histórico (RESTRICT)", async () => {
    const { ficha, supino } = await montarFicha();
    expect(await repos.exercicios.estaEmUso(supino.id)).toBe(true);
    await expect(repos.exercicios.apagar(supino.id)).rejects.toThrow(/FOREIGN KEY/);

    // Mesmo sem a ficha, o histórico do treino segura o exercício.
    const treino = await repos.treinos.iniciarDeFicha(ficha.id, 1000);
    await repos.treinos.finalizar(treino.id, 2000);
    await repos.fichas.apagar(ficha.id);
    expect(await repos.exercicios.estaEmUso(supino.id)).toBe(true);
    await expect(repos.exercicios.apagar(supino.id)).rejects.toThrow(/FOREIGN KEY/);

    const livre = await repos.exercicios.criar({ nome: "Livre", grupoMuscular: "Peito" });
    expect(await repos.exercicios.estaEmUso(livre.id)).toBe(false);
  });
});

describe("fichasRepo", () => {
  it("cria, lista, renomeia e monta blocos em ordem", async () => {
    const { ficha, supino, rosca, triceps } = await montarFicha();
    await repos.fichas.criar("Ficha B");
    await repos.fichas.renomear(ficha.id, "A - Peito e braço");
    expect((await repos.fichas.listar()).map((f) => f.nome)).toEqual([
      "A - Peito e braço",
      "Ficha B",
    ]);

    const completa = await repos.fichas.buscarCompleta(ficha.id);
    expect(completa?.blocos).toHaveLength(2);
    const [b1, b2] = completa!.blocos;
    expect(b1).toMatchObject({ ordem: 0, series: 4, descansoSeg: 90 });
    expect(b1.exercicios).toEqual([
      expect.objectContaining({ exercicioId: supino.id, exercicioNome: "Supino", repsMin: 8, repsMax: 12 }),
    ]);
    expect(b2.ordem).toBe(1);
    expect(b2.exercicios.map((e) => [e.exercicioId, e.ordem])).toEqual([
      [rosca.id, 0],
      [triceps.id, 1],
    ]);
  });

  it("recusa bloco vazio e desfaz bloco com exercício inválido", async () => {
    const ficha = await repos.fichas.criar("F");
    await expect(
      repos.fichas.adicionarBloco(ficha.id, { series: 3, descansoSeg: 60, exercicios: [] }),
    ).rejects.toThrow();
    await expect(
      repos.fichas.adicionarBloco(ficha.id, {
        series: 3,
        descansoSeg: 60,
        exercicios: [{ exercicioId: 999, repsMin: 8, repsMax: 12 }],
      }),
    ).rejects.toThrow(/FOREIGN KEY/);
    expect(await contar("ficha_blocos")).toBe(0);
  });

  it("apagar ficha apaga blocos e exercícios (CASCADE)", async () => {
    const { ficha } = await montarFicha();
    expect(await contar("ficha_bloco_exercicios")).toBe(3);
    await repos.fichas.apagar(ficha.id);
    expect(await contar("ficha_blocos")).toBe(0);
    expect(await contar("ficha_bloco_exercicios")).toBe(0);
    expect(await repos.fichas.buscarCompleta(ficha.id)).toBeNull();
  });
});

describe("treinosRepo", () => {
  it("inicia treino copiando a estrutura da ficha", async () => {
    const { ficha, supino, rosca, triceps } = await montarFicha();
    const treino = await repos.treinos.iniciarDeFicha(ficha.id, 1000);
    expect(treino).toMatchObject({ fichaId: ficha.id, nome: "Treino A", inicio: 1000, fim: null });

    const completo = await repos.treinos.buscarCompleto(treino.id);
    expect(
      completo!.blocos.map((b) => ({
        series: b.series,
        descansoSeg: b.descansoSeg,
        exs: b.exercicios.map((e) => [e.exercicioId, e.repsMin, e.repsMax]),
      })),
    ).toEqual([
      { series: 4, descansoSeg: 90, exs: [[supino.id, 8, 12]] },
      {
        series: 3,
        descansoSeg: 60,
        exs: [
          [rosca.id, 10, 12],
          [triceps.id, 12, 15],
        ],
      },
    ]);
  });

  it("mudar ou apagar a ficha depois não afeta o treino", async () => {
    const { ficha } = await montarFicha();
    const treino = await repos.treinos.iniciarDeFicha(ficha.id, 1000);
    const blocos = await repos.fichas.listarBlocos(ficha.id);
    await repos.fichas.removerBloco(blocos[0].id);
    expect((await repos.treinos.buscarCompleto(treino.id))!.blocos).toHaveLength(2);

    await repos.fichas.apagar(ficha.id);
    const depois = await repos.treinos.buscarCompleto(treino.id);
    expect(depois!.fichaId).toBeNull();
    expect(depois!.blocos).toHaveLength(2);
  });

  it("permite só um treino em andamento", async () => {
    const { ficha } = await montarFicha();
    expect(await repos.treinos.buscarEmAndamento()).toBeNull();
    const t = await repos.treinos.iniciarDeFicha(ficha.id, 1000);
    expect(await repos.treinos.buscarEmAndamento()).toMatchObject({ id: t.id });

    await expect(repos.treinos.iniciarVazio("Extra", 1500)).rejects.toBeInstanceOf(
      TreinoEmAndamentoError,
    );
    // O índice único também barra direto no banco.
    await expect(db.run("INSERT INTO treinos (nome, inicio) VALUES ('X', 1)")).rejects.toThrow(
      /UNIQUE/,
    );

    await repos.treinos.finalizar(t.id, 2000);
    expect(await repos.treinos.buscarEmAndamento()).toBeNull();
    await expect(repos.treinos.finalizar(t.id, 3000)).rejects.toThrow();
    const vazio = await repos.treinos.iniciarVazio("Livre", 4000);
    expect(vazio).toMatchObject({ fichaId: null, nome: "Livre", fim: null });
    expect((await repos.treinos.listarFinalizados()).map((x) => x.id)).toEqual([t.id]);
  });

  it("registra séries (e corrige a mesma série)", async () => {
    const { ficha } = await montarFicha();
    const t = await repos.treinos.iniciarDeFicha(ficha.id, 1000);
    const tbe = (await repos.treinos.buscarCompleto(t.id))!.blocos[0].exercicios[0];

    const s1 = await repos.treinos.registrarSerie({
      treinoBlocoExercicioId: tbe.id,
      numero: 1,
      reps: 10,
      cargaKg: 60,
      feitaEm: 1100,
    });
    expect(s1).toMatchObject({ numero: 1, reps: 10, cargaKg: 60, feitaEm: 1100 });
    const corrigida = await repos.treinos.registrarSerie({
      treinoBlocoExercicioId: tbe.id,
      numero: 1,
      reps: 9,
      cargaKg: 62.5,
      feitaEm: 1200,
    });
    expect(corrigida).toMatchObject({ id: s1.id, reps: 9, cargaKg: 62.5 });
    await repos.treinos.registrarSerie({
      treinoBlocoExercicioId: tbe.id,
      numero: 2,
      reps: 8,
      cargaKg: 62.5,
      feitaEm: 1300,
    });

    const series = (await repos.treinos.buscarCompleto(t.id))!.blocos[0].exercicios[0].series;
    expect(series.map((s) => [s.numero, s.reps, s.cargaKg])).toEqual([
      [1, 9, 62.5],
      [2, 8, 62.5],
    ]);

    await repos.treinos.apagarSerie(series[1].id);
    expect(await contar("series")).toBe(1);
  });

  it("última carga vem do treino finalizado mais recente, ignorando o em andamento", async () => {
    const { ficha, supino, rosca } = await montarFicha();
    const serieDoSupino = async (treinoId: number, numero: number, carga: number, em: number) => {
      const tbe = (await repos.treinos.buscarCompleto(treinoId))!.blocos[0].exercicios[0];
      return repos.treinos.registrarSerie({
        treinoBlocoExercicioId: tbe.id,
        numero,
        reps: 10,
        cargaKg: carga,
        feitaEm: em,
      });
    };

    expect(await repos.treinos.ultimaCarga(supino.id)).toBeNull();

    const t1 = await repos.treinos.iniciarDeFicha(ficha.id, 1000);
    await serieDoSupino(t1.id, 1, 50, 1100);
    await serieDoSupino(t1.id, 2, 55, 1200);
    // Ainda em andamento: não conta.
    expect(await repos.treinos.ultimaCarga(supino.id)).toBeNull();
    await repos.treinos.finalizar(t1.id, 1500);
    expect(await repos.treinos.ultimaCarga(supino.id)).toMatchObject({
      cargaKg: 55,
      feitaEm: 1200,
      treinoId: t1.id,
    });

    const t2 = await repos.treinos.iniciarDeFicha(ficha.id, 2000);
    await serieDoSupino(t2.id, 1, 70, 2100);
    expect(await repos.treinos.ultimaCarga(supino.id)).toMatchObject({ cargaKg: 55 });
    await repos.treinos.finalizar(t2.id, 2500);
    expect(await repos.treinos.ultimaCarga(supino.id)).toMatchObject({ cargaKg: 70, treinoId: t2.id });

    // Outro exercício não interfere.
    expect(await repos.treinos.ultimaCarga(rosca.id)).toBeNull();
  });

  it("apagar treino apaga blocos, exercícios e séries (CASCADE)", async () => {
    const { ficha } = await montarFicha();
    const t = await repos.treinos.iniciarDeFicha(ficha.id, 1000);
    const tbe = (await repos.treinos.buscarCompleto(t.id))!.blocos[0].exercicios[0];
    await repos.treinos.registrarSerie({ treinoBlocoExercicioId: tbe.id, numero: 1, reps: 10, cargaKg: 50 });

    await repos.treinos.apagar(t.id);
    for (const tabela of ["treinos", "treino_blocos", "treino_bloco_exercicios", "series"]) {
      expect(await contar(tabela)).toBe(0);
    }
    expect(await contar("ficha_blocos")).toBe(2); // a ficha fica intacta
  });

  it("falha ao iniciar de ficha inexistente sem deixar lixo", async () => {
    await expect(repos.treinos.iniciarDeFicha(999)).rejects.toThrow(/não encontrada/);
    expect(await contar("treinos")).toBe(0);
  });
});
