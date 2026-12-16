import { act, fireEvent, within } from "@testing-library/react-native";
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
const MIN = 60_000;
// Horário local: o texto esperado não depende do fuso do Jest.
const INICIO = new Date(2026, 11, 16, 9, 5).getTime(); // qua, 16/12/2026 09:05

/** Treino finalizado "Treino A": supino (2 séries feitas) + bi-set rosca/tríceps (1 rodada). */
async function treinoFinalizado() {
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
  const t = await repos.treinos.iniciarDeFicha(ficha.id, INICIO);
  const [b1, b2] = (await repos.treinos.buscarCompleto(t.id))!.blocos;
  const reg = (id: number, numero: number, reps: number, cargaKg: number) =>
    repos.treinos.registrarSerie({ treinoBlocoExercicioId: id, numero, reps, cargaKg });
  await reg(b1.exercicios[0].id, 1, 10, 40);
  await reg(b1.exercicios[0].id, 2, 8, 42.5);
  await reg(b2.exercicios[0].id, 1, 12, 10);
  await reg(b2.exercicios[1].id, 1, 15, 7.5);
  await repos.treinos.finalizar(t.id, INICIO + 65 * MIN);
  return { treino: t, b1, b2 };
}

async function abrirHistorico() {
  await renderRouter(APP_DIR);
  await testRouter.push("/historico");
}

describe("aba Histórico", () => {
  it("mostra estado vazio sem treinos finalizados", async () => {
    await abrirHistorico();
    expect(await screen.findByTestId("historico-vazio")).toBeOnTheScreen();
    expect(screen.getByText("Nenhum treino finalizado ainda.")).toBeOnTheScreen();
  });

  it("lista treinos finalizados com data, nome, duração, volume e séries (mais recentes primeiro)", async () => {
    const { treino } = await treinoFinalizado();
    const antigo = await repos.treinos.iniciarVazio("Treino livre", INICIO - 24 * 60 * MIN);
    await repos.treinos.finalizar(antigo.id, INICIO - 24 * 60 * MIN + 30 * MIN);
    await abrirHistorico();

    const item = await screen.findByTestId(`historico-item-${treino.id}`);
    expect(within(item).getByText("qua, 16/12/2026 · 09:05")).toBeOnTheScreen();
    expect(within(item).getByText("Treino A")).toBeOnTheScreen();
    // 400 + 340 + 120 + 112,5 = 972,5 kg
    expect(screen.getByTestId(`historico-resumo-${treino.id}`).props.children).toBe(
      "1h 05min · 972,5 kg · 4 séries",
    );
    expect(screen.getByTestId(`historico-resumo-${antigo.id}`).props.children).toBe("30min · 0 kg · 0 séries");

    const nomes = screen.getAllByText(/^Treino (A|livre)$/).map((t) => t.props.children);
    expect(nomes).toEqual(["Treino A", "Treino livre"]);
  });

  it("abre o detalhe com séries agrupadas por bloco (bi-set com A/B) e volume por exercício", async () => {
    const { treino, b1, b2 } = await treinoFinalizado();
    await abrirHistorico();

    await fireEvent.press(await screen.findByTestId(`historico-item-${treino.id}`));
    expect(screen).toHavePathname(`/historico/${treino.id}`);
    expect(await screen.findByTestId("detalhe-treino")).toBeOnTheScreen();
    expect(screen.getByTestId("detalhe-resumo").props.children).toBe("1h 05min · 972,5 kg · 4 séries");

    const bloco1 = screen.getByTestId(`detalhe-bloco-${b1.id}`);
    expect(within(bloco1).queryByText("Bi-set")).toBeNull();
    expect(within(bloco1).getByText("Supino")).toBeOnTheScreen();
    expect(within(bloco1).getByText("Série 1 — 10 × 40 kg")).toBeOnTheScreen();
    expect(within(bloco1).getByText("Série 2 — 8 × 42,5 kg")).toBeOnTheScreen();
    expect(within(bloco1).getByText("740 kg")).toBeOnTheScreen();

    const bloco2 = screen.getByTestId(`detalhe-bloco-${b2.id}`);
    expect(within(bloco2).getByText("Bi-set")).toBeOnTheScreen();
    expect(within(bloco2).getByText("A. Rosca")).toBeOnTheScreen();
    expect(within(bloco2).getByText("A1 — 12 × 10 kg")).toBeOnTheScreen();
    expect(within(bloco2).getByText("B. Tríceps")).toBeOnTheScreen();
    expect(within(bloco2).getByText("B1 — 15 × 7,5 kg")).toBeOnTheScreen();
    expect(screen.getByTestId(`volume-exercicio-${b2.exercicios[1].id}`).props.children).toBe("112,5 kg");
  });

  it("apaga o treino só depois de confirmar e volta para a lista", async () => {
    const { treino } = await treinoFinalizado();
    const alerta = jest.spyOn(Alert, "alert");
    await abrirHistorico();
    await fireEvent.press(await screen.findByTestId(`historico-item-${treino.id}`));

    await fireEvent.press(await screen.findByTestId("apagar-treino"));
    expect(alerta).toHaveBeenCalledTimes(1);
    expect(await repos.treinos.buscarPorId(treino.id)).not.toBeNull(); // ainda não apagou

    const botoes = alerta.mock.calls[0][2]!;
    await act(async () => {
      await botoes.find((b) => b.style === "destructive")!.onPress!();
    });

    expect(await screen.findByTestId("historico-vazio")).toBeOnTheScreen();
    expect(screen).toHavePathname("/historico");
    expect(await repos.treinos.buscarPorId(treino.id)).toBeNull();
    expect(await mockDb.all("SELECT id FROM series")).toEqual([]);
  });

  it("cancelar a confirmação mantém o treino", async () => {
    const { treino } = await treinoFinalizado();
    const alerta = jest.spyOn(Alert, "alert");
    await renderRouter(APP_DIR);
    await testRouter.push(`/historico/${treino.id}`);

    await fireEvent.press(await screen.findByTestId("apagar-treino"));
    const cancelar = alerta.mock.calls[0][2]!.find((b) => b.style === "cancel")!;
    expect(cancelar.onPress).toBeUndefined();
    expect(await repos.treinos.buscarPorId(treino.id)).not.toBeNull();
  });
});
