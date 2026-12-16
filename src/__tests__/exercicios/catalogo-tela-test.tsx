import { fireEvent } from "@testing-library/react-native";
import { renderRouter, screen, testRouter } from "expo-router/testing-library";
import type { ReactNode } from "react";
import { Alert } from "react-native";

import { createRepos, type Repos } from "@/db/repos";
import { createTestDb, type TestDb } from "@/db/testing/betterSqliteDb";

// No Jest não há expo-sqlite nativo: o DatabaseProvider usa better-sqlite3 em memória.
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
  // Sem seed: cada teste monta um catálogo pequeno (o SectionList só renderiza os primeiros itens).
  mockDb = await createTestDb({ seed: false });
  repos = createRepos(mockDb);
  await repos.exercicios.criar({ nome: "Supino reto", grupoMuscular: "Peito" });
  await repos.exercicios.criar({ nome: "Crucifixo", grupoMuscular: "Peito" });
  await repos.exercicios.criar({ nome: "Tríceps testa", grupoMuscular: "Tríceps" });
  await repos.exercicios.criar({ nome: "Puxada frontal", grupoMuscular: "Costas" });
});
afterEach(() => {
  mockDb.close();
  jest.restoreAllMocks();
});

const APP_DIR = "./src/app";

async function abrirCatalogo() {
  await renderRouter(APP_DIR, { initialUrl: "/exercicios" });
  expect(await screen.findByText("4 exercícios cadastrados")).toBeOnTheScreen();
}

describe("aba Exercícios", () => {
  it("lista os exercícios agrupados por grupo muscular", async () => {
    await abrirCatalogo();

    for (const grupo of ["Peito", "Costas", "Tríceps"]) {
      expect(screen.getByText(grupo)).toBeOnTheScreen();
    }
    for (const nome of ["Supino reto", "Crucifixo", "Tríceps testa", "Puxada frontal"]) {
      expect(screen.getByText(nome)).toBeOnTheScreen();
    }
  });

  it("filtra pela busca ignorando acentos e maiúsculas", async () => {
    await abrirCatalogo();

    await fireEvent.changeText(screen.getByLabelText("Buscar exercício"), "TRICEPS");

    expect(screen.getByText("Tríceps testa")).toBeOnTheScreen();
    expect(screen.queryByText("Supino reto")).not.toBeOnTheScreen();
    expect(screen.queryByText("Peito")).not.toBeOnTheScreen();

    await fireEvent.changeText(screen.getByLabelText("Buscar exercício"), "xyz");
    expect(screen.getByText("Nenhum exercício encontrado.")).toBeOnTheScreen();
  });

  it("cria um exercício e ele aparece na lista ao voltar", async () => {
    await abrirCatalogo();

    await fireEvent.press(screen.getByText("Novo exercício"));
    expect(screen).toHavePathname("/exercicio/novo");

    await fireEvent.changeText(await screen.findByLabelText("Nome do exercício"), "Rosca martelo");
    await fireEvent.press(screen.getByText("Bíceps"));
    await fireEvent.press(screen.getByText("Salvar"));

    expect(await screen.findByText("Rosca martelo")).toBeOnTheScreen();
    expect(screen).toHavePathname("/exercicios");
    expect(screen.getByText("5 exercícios cadastrados")).toBeOnTheScreen();
    expect(await repos.exercicios.contar()).toBe(5);
  });

  it("exige nome e grupo antes de salvar", async () => {
    await abrirCatalogo();
    await testRouter.push("/exercicio/novo");

    await fireEvent.press(await screen.findByText("Salvar"));
    expect(screen.getByText("Informe o nome do exercício.")).toBeOnTheScreen();

    await fireEvent.changeText(screen.getByLabelText("Nome do exercício"), "Algo");
    await fireEvent.press(screen.getByText("Salvar"));
    expect(screen.getByText("Escolha o grupo muscular.")).toBeOnTheScreen();
  });

  it("mostra mensagem amigável para nome duplicado", async () => {
    await abrirCatalogo();
    await testRouter.push("/exercicio/novo");

    await fireEvent.changeText(await screen.findByLabelText("Nome do exercício"), "supino RETO");
    await fireEvent.press(screen.getByText("Peito"));
    await fireEvent.press(screen.getByText("Salvar"));

    expect(
      await screen.findByText('Já existe um exercício chamado "supino RETO".'),
    ).toBeOnTheScreen();
    expect(screen).toHavePathname("/exercicio/novo");
    expect(await repos.exercicios.contar()).toBe(4);
  });

  it("edita um exercício tocando nele", async () => {
    await abrirCatalogo();

    await fireEvent.press(screen.getByText("Crucifixo"));
    const campo = await screen.findByDisplayValue("Crucifixo");
    await fireEvent.changeText(campo, "Crucifixo reto");
    await fireEvent.press(screen.getByText("Salvar"));

    expect(await screen.findByText("Crucifixo reto")).toBeOnTheScreen();
    expect(screen.queryByText("Crucifixo")).not.toBeOnTheScreen();
  });

  it("apaga um exercício livre após confirmar", async () => {
    const alerta = jest.spyOn(Alert, "alert");
    const livre = (await repos.exercicios.listar()).find((e) => e.nome === "Puxada frontal")!;
    await abrirCatalogo();
    await testRouter.push(`/exercicio/${livre.id}`);
    await screen.findByDisplayValue("Puxada frontal");

    await fireEvent.press(screen.getByText("Apagar exercício"));

    expect(alerta).toHaveBeenCalledWith("Apagar exercício?", expect.any(String), expect.any(Array));
    const botoes = alerta.mock.calls[0][2]!;
    await botoes.find((b) => b.text === "Apagar")!.onPress!();

    expect(await screen.findByText("3 exercícios cadastrados")).toBeOnTheScreen();
    expect(screen.queryByText("Puxada frontal")).not.toBeOnTheScreen();
    expect(await repos.exercicios.buscarPorId(livre.id)).toBeNull();
  });

  it("bloqueia apagar exercício usado em ficha", async () => {
    const alerta = jest.spyOn(Alert, "alert");
    const supino = (await repos.exercicios.listar()).find((e) => e.nome === "Supino reto")!;
    const ficha = await repos.fichas.criar("Treino A");
    await repos.fichas.adicionarBloco(ficha.id, {
      series: 3,
      descansoSeg: 60,
      exercicios: [{ exercicioId: supino.id, repsMin: 8, repsMax: 12 }],
    });
    await abrirCatalogo();
    await testRouter.push(`/exercicio/${supino.id}`);
    await screen.findByDisplayValue("Supino reto");

    await fireEvent.press(screen.getByText("Apagar exercício"));

    expect(alerta).toHaveBeenCalledTimes(1);
    expect(alerta).toHaveBeenCalledWith(
      "Não é possível apagar",
      expect.stringMatching(/ficha ou no histórico/),
    );
    expect(await repos.exercicios.buscarPorId(supino.id)).not.toBeNull();
  });
});
