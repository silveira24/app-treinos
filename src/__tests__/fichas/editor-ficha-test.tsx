import { fireEvent, within } from "@testing-library/react-native";
import { renderRouter, screen } from "expo-router/testing-library";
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
  mockDb = await createTestDb();
  repos = createRepos(mockDb);
});
afterEach(() => {
  mockDb.close();
  jest.restoreAllMocks();
});

const APP_DIR = "./src/app";

async function abrirFicha(id: number) {
  await renderRouter(APP_DIR, { initialUrl: `/ficha/${id}` });
}

/** Nomes dos exercícios por bloco, direto do banco. */
async function estrutura(fichaId: number) {
  return (await repos.fichas.listarBlocos(fichaId)).map((b) => b.exercicios.map((e) => e.exercicioNome));
}

async function escolherNoSeletor(...nomes: string[]) {
  for (const nome of nomes) {
    await fireEvent.changeText(await screen.findByLabelText("Buscar exercício"), nome);
    await fireEvent.press(await screen.findByRole("checkbox", { name: nome }));
  }
  await fireEvent.press(screen.getByRole("button", { name: `Adicionar (${nomes.length})` }));
}

describe("editar ficha", () => {
  it("adiciona um bloco normal e um bi-set escolhendo do catálogo", async () => {
    const ficha = await repos.fichas.criar("Treino A");
    await abrirFicha(ficha.id);
    expect(await screen.findByText(/Ficha vazia/)).toBeOnTheScreen();

    await fireEvent.press(screen.getByText("+ Adicionar bloco"));
    await escolherNoSeletor("Supino reto com barra");
    expect(await screen.findByText("Bloco 1")).toBeOnTheScreen();
    expect(screen.getByText("Supino reto com barra")).toBeOnTheScreen();

    await fireEvent.press(screen.getByText("+ Adicionar bloco"));
    await escolherNoSeletor("Rosca direta com barra", "Tríceps testa");
    expect(await screen.findByText("Bloco 2 · Bi-set")).toBeOnTheScreen();
    expect(screen.getByText("A. Rosca direta com barra")).toBeOnTheScreen();
    expect(screen.getByText("B. Tríceps testa")).toBeOnTheScreen();

    expect(await estrutura(ficha.id)).toEqual([
      ["Supino reto com barra"],
      ["Rosca direta com barra", "Tríceps testa"],
    ]);
  });

  it("agrupa com o próximo (vira bi-set) e separa de volta", async () => {
    const ficha = await repos.fichas.criar("F");
    const todos = await repos.exercicios.listar();
    const [x, y] = todos;
    for (const e of [x, y]) {
      await repos.fichas.adicionarBloco(ficha.id, {
        series: 3,
        descansoSeg: 60,
        exercicios: [{ exercicioId: e.id, repsMin: 8, repsMax: 12 }],
      });
    }
    await abrirFicha(ficha.id);

    await fireEvent.press(await screen.findByLabelText("Agrupar bloco 1 com o próximo"));
    expect(await screen.findByText("Bloco 1 · Bi-set")).toBeOnTheScreen();
    expect(screen.queryByText("Bloco 2")).toBeNull();
    expect(await estrutura(ficha.id)).toEqual([[x.nome, y.nome]]);

    await fireEvent.press(screen.getByLabelText(`Separar ${x.nome}`));
    expect(await screen.findByText("Bloco 2")).toBeOnTheScreen();
    expect(await estrutura(ficha.id)).toEqual([[y.nome], [x.nome]]);
  });

  it("reordena blocos e exercícios e remove exercício", async () => {
    const ficha = await repos.fichas.criar("F");
    const [a, b, c] = await repos.exercicios.listar();
    await repos.fichas.adicionarBloco(ficha.id, {
      series: 3,
      descansoSeg: 60,
      exercicios: [{ exercicioId: a.id, repsMin: 8, repsMax: 12 }],
    });
    await repos.fichas.adicionarBloco(ficha.id, {
      series: 3,
      descansoSeg: 60,
      exercicios: [
        { exercicioId: b.id, repsMin: 8, repsMax: 12 },
        { exercicioId: c.id, repsMin: 8, repsMax: 12 },
      ],
    });
    await abrirFicha(ficha.id);

    expect(await screen.findByLabelText("Subir bloco 1")).toBeDisabled();
    await fireEvent.press(screen.getByLabelText("Subir bloco 2"));
    expect(await screen.findByText("Bloco 1 · Bi-set")).toBeOnTheScreen();
    expect(await estrutura(ficha.id)).toEqual([[b.nome, c.nome], [a.nome]]);

    await fireEvent.press(screen.getByLabelText(`Descer ${b.nome}`));
    expect(await screen.findByText(`A. ${c.nome}`)).toBeOnTheScreen();
    expect(await estrutura(ficha.id)).toEqual([[c.nome, b.nome], [a.nome]]);

    // Remover exercício da ficha pede confirmação.
    const alerta = jest.spyOn(Alert, "alert");
    await fireEvent.press(screen.getByLabelText(`Remover ${c.nome}`));
    const [titulo, , botoes] = alerta.mock.calls.at(-1)!;
    expect(titulo).toBe("Remover exercício?");
    expect(await estrutura(ficha.id)).toEqual([[c.nome, b.nome], [a.nome]]); // ainda não removeu
    await botoes!.find((x) => x.style === "destructive")!.onPress!();
    expect(await screen.findByText("Bloco 1")).toBeOnTheScreen();
    expect(await estrutura(ficha.id)).toEqual([[b.nome], [a.nome]]);
  });

  it("salva séries, descanso e reps; recusa reps inválidas", async () => {
    const ficha = await repos.fichas.criar("F");
    const [a] = await repos.exercicios.listar();
    await repos.fichas.adicionarBloco(ficha.id, {
      series: 3,
      descansoSeg: 60,
      exercicios: [{ exercicioId: a.id, repsMin: 8, repsMax: 12 }],
    });
    await abrirFicha(ficha.id);

    const series = await screen.findByLabelText("Séries do bloco 1");
    await fireEvent.changeText(series, "5");
    await fireEvent.changeText(screen.getByLabelText("Descanso do bloco 1"), "120");
    await fireEvent(screen.getByLabelText("Descanso do bloco 1"), "blur");
    expect(await screen.findByDisplayValue("120")).toBeOnTheScreen();
    let bloco = (await repos.fichas.listarBlocos(ficha.id))[0];
    expect([bloco.series, bloco.descansoSeg]).toEqual([5, 120]);

    const max = screen.getByLabelText(`Reps máximas de ${a.nome}`);
    await fireEvent.changeText(max, "6");
    await fireEvent(max, "blur");
    expect(await screen.findByText(/deve ser ≥ reps mín/)).toBeOnTheScreen();
    bloco = (await repos.fichas.listarBlocos(ficha.id))[0];
    expect(bloco.exercicios[0].repsMax).toBe(12);

    await fireEvent.changeText(screen.getByLabelText(`Reps mínimas de ${a.nome}`), "4");
    await fireEvent(screen.getByLabelText(`Reps mínimas de ${a.nome}`), "blur");
    await screen.findByDisplayValue("4");
    bloco = (await repos.fichas.listarBlocos(ficha.id))[0];
    expect(bloco.exercicios[0]).toMatchObject({ repsMin: 4, repsMax: 6 });
    expect(screen.queryByText(/deve ser ≥ reps mín/)).toBeNull();
  });

  it("adiciona exercício a um bloco existente pelo seletor", async () => {
    const ficha = await repos.fichas.criar("F");
    const [a] = await repos.exercicios.listar();
    await repos.fichas.adicionarBloco(ficha.id, {
      series: 3,
      descansoSeg: 60,
      exercicios: [{ exercicioId: a.id, repsMin: 8, repsMax: 12 }],
    });
    await abrirFicha(ficha.id);

    await fireEvent.press(await screen.findByLabelText("Adicionar exercício ao bloco 1"));
    expect(screen.getByText("Adicionar ao bloco")).toBeOnTheScreen();
    await escolherNoSeletor("Agachamento livre");
    const bloco = await screen.findByLabelText("Bloco 1");
    expect(within(bloco).getByText("Bloco 1 · Bi-set")).toBeOnTheScreen();
    expect(await estrutura(ficha.id)).toEqual([[a.nome, "Agachamento livre"]]);
  });
});
