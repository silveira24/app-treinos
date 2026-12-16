import { act, fireEvent, waitFor } from "@testing-library/react-native";
import { renderRouter, screen, testRouter } from "expo-router/testing-library";
import type { ReactNode } from "react";
import { Alert, Vibration } from "react-native";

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
let vibrar: jest.SpyInstance;
beforeEach(async () => {
  // Relógio simulado: Date.now(), setTimeout e setInterval só andam quando o teste manda.
  jest.useFakeTimers();
  jest.setSystemTime(1_000_000);
  mockDb = await createTestDb({ seed: false });
  repos = createRepos(mockDb);
  vibrar = jest.spyOn(Vibration, "vibrate").mockImplementation(() => {});
  vibrar.mockClear(); // o Vibration já vem mockado pelo preset: zera as chamadas de outros testes
});
afterEach(() => {
  mockDb.close();
  jest.restoreAllMocks();
  jest.clearAllTimers(); // não deixa timer de um teste vencer no seguinte
  jest.useRealTimers();
});

const APP_DIR = "./src/app";

/** Supino (2 séries, 90 s) e bi-set rosca + tríceps (2 séries, 60 s); treino iniciado. */
async function iniciarTreino() {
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
  await repos.treinos.iniciarDeFicha(ficha.id);
}

/** Avança o relógio simulado (e roda os timers vencidos). */
const passar = (ms: number) => act(() => jest.advanceTimersByTime(ms));
const tempo = () => screen.getByTestId("timer-restante");
const exercicio = (nome: string) =>
  waitFor(() => expect(screen.getByTestId("exercicio-atual")).toHaveTextContent(nome));
const serie = (texto: string) =>
  waitFor(() => expect(screen.getByTestId("serie-atual")).toHaveTextContent(texto));

async function abrirTreino() {
  await iniciarTreino();
  await renderRouter(APP_DIR, { initialUrl: "/treino" });
  await screen.findByTestId("tela-treino");
  expect(screen.queryByTestId("timer")).toBeNull();
}

describe("timer de descanso na tela do treino", () => {
  it("marcar série num bloco normal inicia o timer com o descanso do bloco; ao terminar vibra", async () => {
    await abrirTreino();
    const alerta = jest.spyOn(Alert, "alert");
    await fireEvent.press(screen.getByTestId("concluir-serie"));

    expect(await screen.findByTestId("timer")).toBeOnTheScreen();
    expect(tempo()).toHaveTextContent("01:30");
    await serie("Série 2 de 2");
    await passar(10_000);
    expect(tempo()).toHaveTextContent("01:20");

    // Desfazer a série (pela bolinha) não reinicia o timer.
    await fireEvent.press(screen.getByTestId("bolinha-b1-A1"));
    const botoes = alerta.mock.calls.at(-1)![2]!;
    await act(async () => {
      await botoes.find((b) => b.style === "destructive")!.onPress!();
    });
    await serie("Série 1 de 2");
    expect(tempo()).toHaveTextContent("01:20");

    await passar(80_000);
    expect(vibrar).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId("timer")).toBeNull();
  });

  it("num composto, concluir A1 não inicia; concluir B1 inicia", async () => {
    await abrirTreino();
    await fireEvent.press(screen.getByTestId("pular-exercicio"));
    await exercicio("A. Rosca");
    await fireEvent.press(screen.getByTestId("concluir-serie"));
    await exercicio("B. Tríceps");
    expect(screen.queryByTestId("timer")).toBeNull();

    await fireEvent.press(screen.getByTestId("concluir-serie"));
    await exercicio("A. Rosca");
    expect(await screen.findByTestId("timer")).toBeOnTheScreen();
    expect(tempo()).toHaveTextContent("01:00");
  });

  it("pausar/retomar, −15 s, +15 s e pular", async () => {
    await abrirTreino();
    await fireEvent.press(screen.getByTestId("concluir-serie"));
    await screen.findByTestId("timer");

    await fireEvent.press(screen.getByTestId("timer-mais15"));
    expect(tempo()).toHaveTextContent("01:45");
    await fireEvent.press(screen.getByTestId("timer-menos15"));
    await fireEvent.press(screen.getByTestId("timer-menos15"));
    expect(tempo()).toHaveTextContent("01:15");

    await passar(5_000);
    expect(tempo()).toHaveTextContent("01:10");
    await fireEvent.press(screen.getByTestId("timer-pausar"));
    expect(screen.getByText("Descanso pausado")).toBeOnTheScreen();
    await passar(60_000); // pausado: não corre
    expect(tempo()).toHaveTextContent("01:10");
    await fireEvent.press(screen.getByRole("button", { name: "Retomar" }));
    await passar(10_000);
    expect(tempo()).toHaveTextContent("01:00");

    await fireEvent.press(screen.getByTestId("timer-pular"));
    expect(screen.queryByTestId("timer")).toBeNull();
    await passar(120_000);
    expect(vibrar).not.toHaveBeenCalled();
  });

  it("trocar de tela (seletor, outra aba) mantém o tempo certo", async () => {
    await iniciarTreino();
    // Abre pela aba Treinar: o app retoma o treino em andamento (dá para voltar à aba).
    await renderRouter(APP_DIR);
    await screen.findByTestId("tela-treino");
    await fireEvent.press(screen.getByTestId("concluir-serie"));
    await screen.findByTestId("timer");

    // Abre e fecha o seletor de exercícios (pela lista).
    await fireEvent.press(screen.getByTestId("abrir-exercicios"));
    await fireEvent.press(await screen.findByTestId("adicionar-exercicio"));
    await screen.findByLabelText("Buscar exercício");
    await passar(10_000);
    await testRouter.back();
    await screen.findByTestId("tela-treino");
    expect(tempo()).toHaveTextContent("01:20");

    // Sai da tela do treino (aba Treinar), espera 30 s e volta.
    await testRouter.back();
    expect(await screen.findByTestId("banner-treino")).toBeOnTheScreen();
    await passar(30_000);
    await fireEvent.press(screen.getByTestId("continuar-treino"));
    await screen.findByTestId("tela-treino");
    expect(tempo()).toHaveTextContent("00:50");
  });

  it("o cronômetro conta o tempo total desde o início do treino", async () => {
    await abrirTreino();
    expect(screen.getByTestId("cronometro")).toHaveTextContent("00:00");
    await passar(65_000);
    expect(screen.getByTestId("cronometro")).toHaveTextContent("01:05");
    await passar(60 * 60_000);
    expect(screen.getByTestId("cronometro")).toHaveTextContent("1:01:05");
  });
});
