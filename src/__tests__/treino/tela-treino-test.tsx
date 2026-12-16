import { fireEvent, waitFor, within } from "@testing-library/react-native";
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

/** Aba Treinar → detalhe da ficha → "Iniciar treino". */
async function iniciarPelaAba(nome = "Treino A") {
  await fireEvent.press(await screen.findByRole("button", { name: `Abrir ficha ${nome}` }));
  await fireEvent.press(await screen.findByRole("button", { name: `Iniciar treino ${nome}` }));
}

/** Confirma o último alerta pelo texto do botão (ou o destrutivo). */
async function confirmarAlerta(alerta: jest.SpyInstance, texto?: string) {
  const botoes = alerta.mock.calls.at(-1)![2] as { text?: string; style?: string; onPress?: () => unknown }[];
  await botoes.find((b) => (texto ? b.text === texto : b.style === "destructive"))!.onPress!();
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
    await iniciarPelaAba();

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

  it("o treino só tem campos de registro; editar fica atrás do botão Editar do bloco", async () => {
    const { ficha } = await montarFicha();
    await repos.treinos.iniciarDeFicha(ficha.id);
    await renderRouter(APP_DIR, { initialUrl: "/treino" });
    await screen.findByTestId("tela-treino");

    expect(screen.getByTestId("editar-bloco-1")).toBeOnTheScreen();
    expect(screen.getByTestId("series-bloco-1")).toHaveTextContent("2 séries · descanso 1:30");
    expect(screen.queryByText("+ Série")).toBeNull();
    expect(screen.queryByText("− Série")).toBeNull();
    expect(screen.queryByText("Remover")).toBeNull();
    expect(screen.queryByText("+ Exercício")).toBeNull();
  });

  it("Editar bloco: muda séries/descanso/reps e confirma antes de apagar séries registradas", async () => {
    const { ficha } = await montarFicha();
    await repos.treinos.iniciarDeFicha(ficha.id);
    const alerta = jest.spyOn(Alert, "alert");
    await renderRouter(APP_DIR, { initialUrl: "/treino" });
    await screen.findByTestId("tela-treino");

    // +1 série, descanso +15 s e reps 6–8.
    await fireEvent.press(screen.getByTestId("editar-bloco-1"));
    await screen.findByTestId("tela-editar-bloco");
    await fireEvent.press(screen.getByRole("button", { name: "Mais uma série" }));
    await fireEvent.press(screen.getByRole("button", { name: "Mais 15 segundos de descanso" }));
    await fireEvent.changeText(screen.getByLabelText("Reps mínimas de Supino"), "6");
    await fireEvent.changeText(screen.getByLabelText("Reps máximas de Supino"), "8");
    await fireEvent.press(screen.getByRole("button", { name: "Salvar" }));
    expect(await screen.findByTestId("serie-b1-A3")).toBeOnTheScreen();
    expect(screen.getByTestId("series-bloco-1")).toHaveTextContent("3 séries · descanso 1:45");
    expect(screen.getByTestId("ultima-b1-A")).toHaveTextContent(/Alvo 6–8 reps/);

    // Marca A1 e A2 e reduz para 1 série: pede confirmação (1 registro some).
    await fireEvent.press(screen.getByTestId("marcar-b1-A1"));
    await screen.findByTestId("feita-b1-A1");
    await fireEvent.press(screen.getByTestId("marcar-b1-A2"));
    await screen.findByTestId("feita-b1-A2");
    await fireEvent.press(screen.getByTestId("editar-bloco-1"));
    await screen.findByTestId("tela-editar-bloco");
    expect(screen.getByText("2 séries registradas hoje")).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText("Séries"), "1");
    await fireEvent.press(screen.getByRole("button", { name: "Salvar" }));
    const [titulo, msg] = alerta.mock.calls.at(-1)!;
    expect(titulo).toBe("Remover séries?");
    expect(msg).toMatch(/1 série já registrada será apagada/);
    expect(await seriesNoBanco()).toHaveLength(2); // ainda não apagou
    await confirmarAlerta(alerta, "Salvar");

    expect(await screen.findByTestId("tela-treino")).toBeOnTheScreen();
    expect(await screen.findByTestId("series-bloco-1")).toHaveTextContent(/^1 série ·/);
    expect(screen.queryByTestId("serie-b1-A2")).toBeNull();
    expect(await seriesNoBanco()).toEqual(["Supino#1 8×0"]);

    // A ficha não muda.
    const f = await repos.fichas.listarBlocos(ficha.id);
    expect(f.map((b) => [b.series, b.descansoSeg, b.exercicios[0].repsMin])).toEqual([
      [2, 90, 8],
      [2, 60, 10],
    ]);
  });

  it("adiciona exercício ao treino (seletor → detalhe) e reorganiza blocos pela edição", async () => {
    const { ficha } = await montarFicha();
    await repos.treinos.iniciarDeFicha(ficha.id);
    const alerta = jest.spyOn(Alert, "alert");
    await renderRouter(APP_DIR, { initialUrl: "/treino" });
    await screen.findByTestId("tela-treino");

    // Novo bloco: seletor (toque único) → detalhe → Salvar.
    await fireEvent.press(screen.getByTestId("adicionar-exercicio"));
    await fireEvent.press(await screen.findByRole("button", { name: "Rosca" }));
    await fireEvent.press(await screen.findByRole("button", { name: "Salvar" }));
    expect(await screen.findByText("Bloco 3")).toBeOnTheScreen();
    expect(screen.getByTestId("series-bloco-3")).toHaveTextContent("3 séries · descanso 1:30");

    // Bloco 2 (bi-set): tira o tríceps (com confirmação) e junta o supino... via "+ Adicionar ao composto".
    await fireEvent.press(screen.getByTestId("editar-bloco-2"));
    await screen.findByTestId("tela-editar-bloco");
    await fireEvent.press(screen.getByRole("button", { name: "Remover Tríceps" }));
    await confirmarAlerta(alerta);
    await waitFor(() => expect(screen.queryByText("B. Tríceps")).toBeNull()); // deixou de ser bi-set
    await fireEvent.press(screen.getByRole("button", { name: "+ Adicionar exercício ao composto" }));
    await fireEvent.press(await screen.findByRole("button", { name: "Supino" }));
    await fireEvent.press(await screen.findByRole("button", { name: "Adicionar ao composto" }));
    expect(await screen.findByText("B. Supino")).toBeOnTheScreen();

    // Move o bloco 2 para cima e volta ao treino.
    await fireEvent.press(screen.getByTestId("subir-bloco"));
    await waitFor(() => expect(screen.getByTestId("subir-bloco")).toBeDisabled());
    await testRouter.back();
    await screen.findByTestId("tela-treino");
    expect(await screen.findByText("Próxima: A1 · Rosca")).toBeOnTheScreen();

    // Remove o último bloco (com confirmação) pela edição.
    await fireEvent.press(screen.getByTestId("editar-bloco-3"));
    await fireEvent.press(await screen.findByTestId("remover-bloco"));
    await confirmarAlerta(alerta);
    await screen.findByTestId("tela-treino");
    await waitFor(() => expect(screen.queryByText("Bloco 3")).toBeNull());

    const t = await repos.treinos.buscarCompleto((await repos.treinos.buscarEmAndamento())!.id);
    expect(t!.blocos.map((b) => b.exercicios.map((e) => e.exercicioNome))).toEqual([
      ["Rosca", "Supino"],
      ["Supino"],
    ]);
    const f = await repos.fichas.listarBlocos(ficha.id);
    expect(f.map((b) => b.exercicios.map((e) => e.exercicioNome))).toEqual([
      ["Supino"],
      ["Rosca", "Tríceps"],
    ]);
  });

  it("finaliza com confirmação e volta para a aba Treinar", async () => {
    const { ficha } = await montarFicha();
    const alerta = jest.spyOn(Alert, "alert");
    await renderRouter(APP_DIR);
    await iniciarPelaAba();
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
    await iniciarPelaAba();
    await screen.findByTestId("tela-treino");

    // Volta para o detalhe da ficha (sem finalizar): tentar iniciar de novo oferece continuar.
    await testRouter.back();
    await fireEvent.press(await screen.findByRole("button", { name: "Iniciar treino Treino A" }));
    const [titulo, , botoes] = alerta.mock.calls.at(-1)!;
    expect(titulo).toBe("Treino em andamento");
    expect((await repos.treinos.listarFinalizados()).length).toBe(0);
    const n = await mockDb.get<{ n: number }>("SELECT COUNT(*) AS n FROM treinos");
    expect(n!.n).toBe(1);

    await botoes!.find((b) => b.text === "Continuar treino")!.onPress!();
    expect(await screen.findByTestId("tela-treino")).toBeOnTheScreen();

    // Na aba Treinar aparece o banner do treino em andamento.
    await testRouter.back();
    await testRouter.back();
    expect(await screen.findByTestId("banner-treino")).toBeOnTheScreen();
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
