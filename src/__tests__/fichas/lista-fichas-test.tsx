import { fireEvent, waitFor } from "@testing-library/react-native";
import { renderRouter, screen } from "expo-router/testing-library";
import type { ReactNode } from "react";
import { Alert } from "react-native";

import { createRepos } from "@/db/repos";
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

beforeEach(async () => {
  mockDb = await createTestDb();
});
afterEach(() => {
  mockDb.close();
  jest.restoreAllMocks();
});

const APP_DIR = "./src/app";

describe("aba Treinar — lista de fichas", () => {
  it("mostra cada ficha só como cartão com resumo, sem iniciar/renomear/apagar", async () => {
    const repos = createRepos(mockDb);
    await repos.fichas.criar("Treino B");
    const a = await repos.fichas.criar("Treino A");
    const [x, y, z] = await repos.exercicios.listar();
    await repos.fichas.adicionarBloco(a.id, {
      series: 3,
      descansoSeg: 90,
      exercicios: [{ exercicioId: x.id, repsMin: 8, repsMax: 12 }],
    });
    await repos.fichas.adicionarBloco(a.id, {
      series: 3,
      descansoSeg: 60,
      exercicios: [
        { exercicioId: y.id, repsMin: 8, repsMax: 12 },
        { exercicioId: z.id, repsMin: 8, repsMax: 12 },
      ],
    });
    await renderRouter(APP_DIR);

    expect(await screen.findByText("Treino A")).toBeOnTheScreen();
    const nomes = screen.getAllByText(/^Treino [AB]$/).map((t) => t.props.children);
    expect(nomes).toEqual(["Treino A", "Treino B"]);
    expect(screen.getByText("3 exercícios · 1 bi-set")).toBeOnTheScreen();
    expect(screen.getByText("Nenhum exercício")).toBeOnTheScreen();
    // Ações da ficha ficam no detalhe, não no cartão.
    expect(screen.queryByText(/Iniciar treino/)).toBeNull();
    expect(screen.queryByText(/Renomear/)).toBeNull();
    expect(screen.queryByText(/Apagar/)).toBeNull();
  });

  it("cria ficha pedindo o nome e abre o detalhe", async () => {
    await renderRouter(APP_DIR);
    await screen.findByText(/Nenhuma ficha ainda/);

    await fireEvent.press(screen.getByText("+ Nova ficha"));
    expect(screen.getByRole("button", { name: "Salvar" })).toBeDisabled();
    await fireEvent.changeText(screen.getByLabelText("Nome da ficha"), "  Pernas  ");
    await fireEvent.press(screen.getByRole("button", { name: "Salvar" }));

    expect(await screen.findByText(/Ficha vazia/)).toBeOnTheScreen();
    const fichas = await createRepos(mockDb).fichas.listar();
    expect(fichas.map((f) => f.nome)).toEqual(["Pernas"]);
    expect(screen).toHavePathname(`/ficha/${fichas[0].id}`);
  });

  it("abre o detalhe ao tocar na ficha", async () => {
    const ficha = await createRepos(mockDb).fichas.criar("Costas");
    await renderRouter(APP_DIR);

    await fireEvent.press(await screen.findByLabelText("Abrir ficha Costas"));

    expect(await screen.findByText(/Ficha vazia/)).toBeOnTheScreen();
    expect(screen).toHavePathname(`/ficha/${ficha.id}`);
  });
});

describe("detalhe da ficha — iniciar, renomear, apagar", () => {
  it("renomeia a ficha pelo detalhe", async () => {
    const ficha = await createRepos(mockDb).fichas.criar("Velho");
    await renderRouter(APP_DIR, { initialUrl: `/ficha/${ficha.id}` });

    await fireEvent.press(await screen.findByRole("button", { name: "Renomear ficha" }));
    expect(screen.getByLabelText("Nome da ficha").props.value).toBe("Velho");
    await fireEvent.changeText(screen.getByLabelText("Nome da ficha"), "Novo");
    await fireEvent.press(screen.getByRole("button", { name: "Salvar" }));

    await waitFor(async () =>
      expect((await createRepos(mockDb).fichas.buscarPorId(ficha.id))?.nome).toBe("Novo"),
    );
  });

  it("apaga a ficha só depois de confirmar e volta para a lista", async () => {
    await createRepos(mockDb).fichas.criar("Descartável");
    const alerta = jest.spyOn(Alert, "alert");
    await renderRouter(APP_DIR);
    await fireEvent.press(await screen.findByLabelText("Abrir ficha Descartável"));

    await fireEvent.press(await screen.findByRole("button", { name: "Apagar ficha" }));
    expect(alerta).toHaveBeenCalledTimes(1);
    expect(await createRepos(mockDb).fichas.listar()).toHaveLength(1); // ainda não apagou

    const botoes = alerta.mock.calls[0][2]!;
    await botoes.find((b) => b.style === "destructive")!.onPress!();

    expect(await screen.findByText(/Nenhuma ficha ainda/)).toBeOnTheScreen();
    expect(await createRepos(mockDb).fichas.listar()).toEqual([]);
  });
});
