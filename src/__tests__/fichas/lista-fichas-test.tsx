import { fireEvent } from "@testing-library/react-native";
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
  it("lista as fichas do banco em ordem alfabética", async () => {
    const repos = createRepos(mockDb);
    await repos.fichas.criar("Treino B");
    await repos.fichas.criar("Treino A");
    await renderRouter(APP_DIR);

    expect(await screen.findByText("Treino A")).toBeOnTheScreen();
    const nomes = screen.getAllByText(/^Treino [AB]$/).map((t) => t.props.children);
    expect(nomes).toEqual(["Treino A", "Treino B"]);
    // "Iniciar treino" fica para a Fase 5.
    expect(screen.getAllByRole("button", { name: "Iniciar treino" })[0]).toBeDisabled();
  });

  it("cria ficha pedindo o nome e abre a edição", async () => {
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

  it("abre a edição ao tocar na ficha", async () => {
    const ficha = await createRepos(mockDb).fichas.criar("Costas");
    await renderRouter(APP_DIR);

    await fireEvent.press(await screen.findByLabelText("Editar ficha Costas"));

    expect(await screen.findByText(/Ficha vazia/)).toBeOnTheScreen();
    expect(screen).toHavePathname(`/ficha/${ficha.id}`);
  });

  it("renomeia a ficha", async () => {
    await createRepos(mockDb).fichas.criar("Velho");
    await renderRouter(APP_DIR);

    await fireEvent.press(await screen.findByLabelText("Renomear Velho"));
    expect(screen.getByLabelText("Nome da ficha").props.value).toBe("Velho");
    await fireEvent.changeText(screen.getByLabelText("Nome da ficha"), "Novo");
    await fireEvent.press(screen.getByRole("button", { name: "Salvar" }));

    expect(await screen.findByText("Novo")).toBeOnTheScreen();
    expect(screen.queryByText("Velho")).toBeNull();
  });

  it("apaga a ficha só depois de confirmar", async () => {
    await createRepos(mockDb).fichas.criar("Descartável");
    const alerta = jest.spyOn(Alert, "alert");
    await renderRouter(APP_DIR);

    await fireEvent.press(await screen.findByLabelText("Apagar Descartável"));
    expect(alerta).toHaveBeenCalledTimes(1);
    expect(screen.getByText("Descartável")).toBeOnTheScreen(); // ainda não apagou

    const botoes = alerta.mock.calls[0][2]!;
    await botoes.find((b) => b.style === "destructive")!.onPress!();

    expect(await screen.findByText(/Nenhuma ficha ainda/)).toBeOnTheScreen();
    expect(await createRepos(mockDb).fichas.listar()).toEqual([]);
  });
});
