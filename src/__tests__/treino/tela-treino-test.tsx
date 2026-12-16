import { fireEvent, within } from "@testing-library/react-native";
import { renderRouter, screen, testRouter } from "expo-router/testing-library";
import type { ReactNode } from "react";
import { Alert } from "react-native";

import { createRepos, type Repos } from "@/db/repos";
import { createTestDb, type TestDb } from "@/db/testing/betterSqliteDb";

let mockDb: TestDb;
jest.mock("@/db/DatabaseProvider", () => {
  const { ReposProvider } = jest.requireActual("@/db/ReposProvider");
  return {
    DatabaseProvider: ({ children }: { children: ReactNode }) => (
      <ReposProvider db={mockDb}>{children}</ReposProvider>
    ),
  };
});

let repos: Repos;
beforeEach(async () => {
  mockDb = await createTestDb({ seed: false });
  repos = createRepos(mockDb);
});
afterEach(() => {
  mockDb.close();
  jest.restoreAllMocks();
});

const APP_DIR = "./src/app";

/** Ficha "Treino A": supino (2 séries) e bi-set rosca + tríceps (2 séries). */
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
  return { ficha, supino, rosca, triceps };
}

/** Séries gravadas no banco como "exercício#número reps×carga". */
async function seriesNoBanco() {
  const rows = await mockDb.all<{ nome: string; numero: number; reps: number; carga_kg: number }>(
    `SELECT e.nome, s.numero, s.reps, s.carga_kg FROM series s
       JOIN treino_bloco_exercicios tbe ON tbe.id = s.treino_bloco_exercicio_id
       JOIN exercicios e ON e.id = tbe.exercicio_id
      ORDER BY s.id`,
  );
  return rows.map((r) => `${r.nome}#${r.numero} ${r.reps}×${r.carga_kg}`);
}

const texto = (testID: string) => screen.getByTestId(testID).props.children;
const proxima = async (esperado: string) => expect(await screen.findByText(esperado)).toBeOnTheScreen();

describe("tela do treino", () => {
  it("inicia a partir da ficha na aba Treinar e mostra blocos, alvo e última carga", async () => {
    const { supino } = await montarFicha();
    // Um treino anterior finalizado com supino: vira a referência de carga/reps.
    const antigo = await repos.treinos.iniciarVazio("Antigo", 1000);
    const bloco = await repos.treinos.adicionarBloco(antigo.id, {
      series: 1,
      descansoSeg: 60,
      exercicios: [{ exercicioId: supino.id, repsMin: 8, repsMax: 12 }],
    });
    const tbe = (await repos.treinos.buscarCompleto(antigo.id))!.blocos.find((b) => b.id === bloco)!
      .exercicios[0];
    await repos.treinos.registrarSerie({
      treinoBlocoExercicioId: tbe.id,
      numero: 1,
      reps: 9,
      cargaKg: 42.5,
      feitaEm: 1500,
    });
    await repos.treinos.finalizar(antigo.id, 2000);

    await renderRouter(APP_DIR);
    await fireEvent.press(await screen.findByRole("button", { name: "Iniciar treino Treino A" }));

    expect(await screen.findByTestId("tela-treino")).toBeOnTheScreen();
    expect(screen).toHavePathname("/treino");
    expect(screen.getByText("Bloco 1")).toBeOnTheScreen();
    expect(screen.getByText("Bloco 2 · Bi-set")).toBeOnTheScreen();
    await proxima("Próxima: A1 · Supino");
    expect(screen.getByTestId("ultima-b1-A")).toHaveTextContent(/Alvo 8–12 reps · Última: 42,5 kg × 9/);
    expect(screen.getByTestId("ultima-b2-A")).toHaveTextContent(/Última: primeira vez/);
    // Pré-preenchido com a referência: última vez (supino) e máximo da faixa (rosca, sem histórico).
    expect(texto("reps-b1-A1")).toBe(9);
    expect(screen.getByTestId("carga-b1-A1").props.value).toBe("42,5");
    expect(texto("reps-b2-A1")).toBe(12);
    expect(screen.getByTestId("carga-b2-A1").props.value).toBe("0");
    // A ficha virou treino em andamento no banco.
    expect((await repos.treinos.buscarEmAndamento())?.nome).toBe("Treino A");
  });

  it("marcar série salva no banco na hora; desmarcar apaga", async () => {
    const { ficha } = await montarFicha();
    await repos.treinos.iniciarDeFicha(ficha.id);
    await renderRouter(APP_DIR, { initialUrl: "/treino" });

    await screen.findByTestId("tela-treino");
    // Ajusta: +1 rep (12 → 13), carga digitada com vírgula e depois −0,5 e +0,5 duas vezes.
    await fireEvent.press(screen.getByTestId("reps-mais-b1-A1"));
    await fireEvent.changeText(screen.getByTestId("carga-b1-A1"), "40,5");
    await fireEvent.press(screen.getByTestId("carga-menos-b1-A1"));
    await fireEvent.press(screen.getByTestId("carga-mais-b1-A1"));
    await fireEvent.press(screen.getByTestId("carga-mais-b1-A1"));
    expect(screen.getByTestId("carga-b1-A1").props.value).toBe("41");

    await fireEvent.press(screen.getByTestId("marcar-b1-A1"));

    expect(await screen.findByTestId("feita-b1-A1")).toHaveTextContent("13 reps × 41 kg");
    expect(await seriesNoBanco()).toEqual(["Supino#1 13×41"]);
    expect(texto("progresso")).toEqual(["Séries feitas: ", 1, "/", 6]);
    // A série seguinte herda reps e carga da anterior deste treino.
    expect(texto("reps-b1-A2")).toBe(13);
    expect(screen.getByTestId("carga-b1-A2").props.value).toBe("41");
    await proxima("Próxima: A2 · Supino");

    await fireEvent.press(screen.getByRole("button", { name: "Desmarcar Série 1" }));
    expect(await screen.findByTestId("carga-b1-A1")).toBeOnTheScreen();
    expect(await seriesNoBanco()).toEqual([]);
    await proxima("Próxima: A1 · Supino");
  });

  it("recusa carga inválida sem salvar", async () => {
    const { ficha } = await montarFicha();
    await repos.treinos.iniciarDeFicha(ficha.id);
    const alerta = jest.spyOn(Alert, "alert");
    await renderRouter(APP_DIR, { initialUrl: "/treino" });

    await fireEvent.changeText(await screen.findByTestId("carga-b1-A1"), "abc");
    await fireEvent.press(screen.getByTestId("marcar-b1-A1"));

    expect(alerta).toHaveBeenCalledWith("Carga inválida", expect.any(String));
    expect(await seriesNoBanco()).toEqual([]);
  });

  it("no composto, a próxima série alterna entre os exercícios (A1 → B1 → A2)", async () => {
    const { ficha } = await montarFicha();
    await repos.treinos.iniciarDeFicha(ficha.id);
    await renderRouter(APP_DIR, { initialUrl: "/treino" });
    await screen.findByTestId("tela-treino");

    // As linhas do bi-set aparecem na ordem de execução.
    const bloco2 = within(screen.getByTestId("bloco-2"));
    const linhas = bloco2.getAllByTestId(/^serie-b2-/).map((l) => l.props.testID);
    expect(linhas).toEqual(["serie-b2-A1", "serie-b2-B1", "serie-b2-A2", "serie-b2-B2"]);

    await fireEvent.press(screen.getByTestId("marcar-b1-A1"));
    await fireEvent.press(await screen.findByTestId("marcar-b1-A2"));
    await proxima("Próxima: A1 · Rosca");
    await fireEvent.press(screen.getByTestId("marcar-b2-A1"));
    await proxima("Próxima: B1 · Tríceps");
    await fireEvent.press(screen.getByTestId("marcar-b2-B1"));
    await proxima("Próxima: A2 · Rosca");
    expect(await seriesNoBanco()).toEqual([
      "Supino#1 12×0",
      "Supino#2 12×0",
      "Rosca#1 12×0",
      "Tríceps#1 15×0",
    ]);
  });

  it("altera o treino do dia (séries, exercício, bloco) sem mudar a ficha", async () => {
    const { ficha } = await montarFicha();
    await repos.treinos.iniciarDeFicha(ficha.id);
    const alerta = jest.spyOn(Alert, "alert");
    await renderRouter(APP_DIR, { initialUrl: "/treino" });
    await screen.findByTestId("tela-treino");

    await fireEvent.press(screen.getByTestId("adicionar-serie-1"));
    expect(await screen.findByTestId("serie-b1-A3")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("remover-serie-1"));
    await fireEvent.press(screen.getByTestId("remover-serie-1"));
    expect(await screen.findByText("1 série")).toBeOnTheScreen();
    expect(screen.queryByTestId("serie-b1-A2")).toBeNull();

    // Novo bloco pelo seletor do catálogo.
    await fireEvent.press(screen.getByTestId("adicionar-bloco"));
    await fireEvent.press(await screen.findByRole("checkbox", { name: "Rosca" }));
    await fireEvent.press(screen.getByRole("button", { name: "Adicionar (1)" }));
    expect(await screen.findByText("Bloco 3")).toBeOnTheScreen();

    // Tira o tríceps do bi-set (sem séries feitas: sem confirmação).
    await fireEvent.press(screen.getByRole("button", { name: "Remover Tríceps do treino" }));
    expect(await screen.findByText("Bloco 2")).toBeOnTheScreen();

    // Remove o bloco 1 (com confirmação).
    await fireEvent.press(screen.getByTestId("remover-bloco-1"));
    const botoes = alerta.mock.calls.at(-1)![2]!;
    await botoes.find((b) => b.style === "destructive")!.onPress!();
    expect(await screen.findByText("Próxima: A1 · Rosca")).toBeOnTheScreen();
    expect(screen.queryByText("Bloco 3")).toBeNull();

    const t = await repos.treinos.buscarCompleto((await repos.treinos.buscarEmAndamento())!.id);
    expect(t!.blocos.map((b) => b.exercicios.map((e) => e.exercicioNome))).toEqual([["Rosca"], ["Rosca"]]);
    const f = await repos.fichas.listarBlocos(ficha.id);
    expect(f.map((b) => [b.series, b.exercicios.map((e) => e.exercicioNome)])).toEqual([
      [2, ["Supino"]],
      [2, ["Rosca", "Tríceps"]],
    ]);
  });

  it("finaliza com confirmação e volta para a aba Treinar", async () => {
    const { ficha } = await montarFicha();
    const alerta = jest.spyOn(Alert, "alert");
    await renderRouter(APP_DIR);
    await fireEvent.press(await screen.findByRole("button", { name: "Iniciar treino Treino A" }));
    await fireEvent.press(await screen.findByTestId("marcar-b1-A1"));
    await screen.findByTestId("feita-b1-A1");

    await fireEvent.press(screen.getByTestId("finalizar-treino"));
    const [titulo, msg, botoes] = alerta.mock.calls.at(-1)!;
    expect(titulo).toBe("Finalizar treino?");
    expect(msg).toMatch(/1 de 6 séries feitas \(5 pendentes\)/);
    expect((await repos.treinos.buscarEmAndamento())?.fichaId).toBe(ficha.id); // ainda não finalizou

    await botoes!.find((b) => b.text === "Finalizar")!.onPress!();

    expect(await screen.findByText("+ Nova ficha")).toBeOnTheScreen();
    expect(screen).toHavePathname("/");
    expect(await repos.treinos.buscarEmAndamento()).toBeNull();
    const finalizados = await repos.treinos.listarFinalizados();
    expect(finalizados.map((t) => [t.nome, t.fim !== null])).toEqual([["Treino A", true]]);
    expect(screen.queryByTestId("banner-treino")).toBeNull();
  });

  it("descarta com confirmação, apagando o treino e as séries", async () => {
    const { ficha } = await montarFicha();
    await repos.treinos.iniciarDeFicha(ficha.id);
    const alerta = jest.spyOn(Alert, "alert");
    await renderRouter(APP_DIR, { initialUrl: "/treino" });
    await fireEvent.press(await screen.findByTestId("marcar-b1-A1"));
    await screen.findByTestId("feita-b1-A1");

    await fireEvent.press(screen.getByTestId("descartar-treino"));
    const botoes = alerta.mock.calls.at(-1)![2]!;
    await botoes.find((b) => b.text === "Descartar")!.onPress!();

    expect(await screen.findByText("+ Nova ficha")).toBeOnTheScreen();
    expect(await repos.treinos.buscarEmAndamento()).toBeNull();
    expect(await repos.treinos.listarFinalizados()).toEqual([]);
    expect(await seriesNoBanco()).toEqual([]);
  });

  it("ao abrir o app com treino em andamento, retoma direto com as séries marcadas", async () => {
    const { ficha } = await montarFicha();
    const t = await repos.treinos.iniciarDeFicha(ficha.id);
    const tbe = (await repos.treinos.buscarCompleto(t.id))!.blocos[0].exercicios[0];
    await repos.treinos.registrarSerie({ treinoBlocoExercicioId: tbe.id, numero: 1, reps: 10, cargaKg: 50 });

    await renderRouter(APP_DIR);

    expect(await screen.findByTestId("tela-treino")).toBeOnTheScreen();
    expect(screen).toHavePathname("/treino");
    expect(await screen.findByTestId("feita-b1-A1")).toHaveTextContent("10 reps × 50 kg");
    await proxima("Próxima: A2 · Supino");
    expect(screen.getByTestId("carga-b1-A2").props.value).toBe("50");
  });

  it("a aba Treinar mostra o banner e oferece continuar em vez de iniciar outro", async () => {
    await montarFicha();
    const alerta = jest.spyOn(Alert, "alert");
    await renderRouter(APP_DIR);
    await fireEvent.press(await screen.findByRole("button", { name: "Iniciar treino Treino A" }));
    await screen.findByTestId("tela-treino");

    // Volta para a aba (sem finalizar): banner aparece.
    await testRouter.back();
    expect(await screen.findByTestId("banner-treino")).toBeOnTheScreen();

    // Tentar iniciar de novo oferece continuar.
    await fireEvent.press(screen.getByRole("button", { name: "Iniciar treino Treino A" }));
    const [titulo, , botoes] = alerta.mock.calls.at(-1)!;
    expect(titulo).toBe("Treino em andamento");
    expect((await repos.treinos.listarFinalizados()).length).toBe(0);
    const n = await mockDb.get<{ n: number }>("SELECT COUNT(*) AS n FROM treinos");
    expect(n!.n).toBe(1);

    await botoes!.find((b) => b.text === "Continuar treino")!.onPress!();
    expect(await screen.findByTestId("tela-treino")).toBeOnTheScreen();

    await testRouter.back();
    await fireEvent.press(await screen.findByTestId("continuar-treino"));
    expect(await screen.findByTestId("tela-treino")).toBeOnTheScreen();
  });

  it("inicia treino vazio pedindo o nome", async () => {
    await renderRouter(APP_DIR);
    await fireEvent.press(await screen.findByText("+ Treino vazio"));
    await fireEvent.changeText(screen.getByLabelText("Nome do treino"), "Braço extra");
    await fireEvent.press(screen.getByRole("button", { name: "Iniciar" }));

    expect(await screen.findByText(/Treino sem exercícios/)).toBeOnTheScreen();
    expect(await screen.findByText("Treino vazio")).toBeOnTheScreen();
    expect((await repos.treinos.buscarEmAndamento())?.nome).toBe("Braço extra");
  });
});
