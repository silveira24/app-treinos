import { fireEvent, waitFor, within } from "@testing-library/react-native";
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

/** No seletor (seleção única): busca e toca no exercício, que abre o detalhe. */
async function escolherNoSeletor(nome: string) {
  await fireEvent.changeText(await screen.findByLabelText("Buscar exercício"), nome);
  await fireEvent.press(await screen.findByRole("button", { name: nome }));
  await screen.findByTestId("salvar-exercicio");
}

async function blocoSimples(fichaId: number, exercicioId: number, series = 3, descansoSeg = 60) {
  return repos.fichas.adicionarBloco(fichaId, {
    series,
    descansoSeg,
    exercicios: [{ exercicioId, repsMin: 8, repsMax: 12 }],
  });
}

describe("detalhe da ficha", () => {
  it("mostra Iniciar treino, renomear/apagar e os blocos como cartões somente leitura", async () => {
    const ficha = await repos.fichas.criar("Treino A");
    const [a, b, c] = await repos.exercicios.listar();
    await blocoSimples(ficha.id, a.id, 3, 90);
    await repos.fichas.adicionarBloco(ficha.id, {
      series: 4,
      descansoSeg: 75,
      exercicios: [
        { exercicioId: b.id, repsMin: 8, repsMax: 12 },
        { exercicioId: c.id, repsMin: 10, repsMax: 15 },
      ],
    });
    await abrirFicha(ficha.id);

    expect(await screen.findByRole("button", { name: "Iniciar treino Treino A" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Renomear ficha" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Apagar ficha" })).toBeOnTheScreen();
    expect(screen.getByText(/Segure e arraste para reordenar/)).toBeOnTheScreen();

    const cartao1 = screen.getByTestId("bloco-1");
    expect(within(cartao1).getByText(a.nome)).toBeOnTheScreen();
    expect(within(cartao1).getByText("3 × 8–12 · descanso 1:30")).toBeOnTheScreen();
    const cartao2 = screen.getByTestId("bloco-2");
    expect(within(cartao2).getByText("Bloco 2 · Bi-set")).toBeOnTheScreen();
    expect(within(cartao2).getByText(`A. ${b.nome}`)).toBeOnTheScreen();
    expect(within(cartao2).getByText(`B. ${c.nome}`)).toBeOnTheScreen();
    expect(within(cartao2).getByText("10–15")).toBeOnTheScreen();
    expect(within(cartao2).getByText("4 séries · descanso 1:15")).toBeOnTheScreen();
    // Nada editável direto na lista.
    expect(screen.queryAllByDisplayValue(/.*/)).toHaveLength(0);
    expect(screen.queryByLabelText(/Reps (mínimas|máximas)/)).toBeNull();
  });

  it("adiciona exercício: seletor (seleção única) → detalhe → salvar → aparece no cartão", async () => {
    const ficha = await repos.fichas.criar("Treino A");
    await abrirFicha(ficha.id);
    expect(await screen.findByText(/Ficha vazia/)).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole("button", { name: "+ Adicionar exercício" }));
    await escolherNoSeletor("Supino reto com barra");
    // Padrões: 3 séries, 1:30, 8–12.
    expect(screen.getByLabelText("Séries").props.value).toBe("3");
    expect(screen.getByLabelText("Descanso").props.value).toBe("1:30");
    await fireEvent.press(screen.getByRole("button", { name: "Mais uma série" }));
    await fireEvent.press(screen.getByRole("button", { name: "Menos 15 segundos de descanso" }));
    await fireEvent.changeText(screen.getByLabelText("Reps mínimas de Supino reto com barra"), "6");
    await fireEvent.changeText(screen.getByLabelText("Reps máximas de Supino reto com barra"), "10");
    await fireEvent.press(screen.getByRole("button", { name: "Salvar" }));

    expect(await screen.findByText("4 × 6–10 · descanso 1:15")).toBeOnTheScreen();
    expect(screen).toHavePathname(`/ficha/${ficha.id}`);
    const [bloco] = await repos.fichas.listarBlocos(ficha.id);
    expect(bloco).toMatchObject({ series: 4, descansoSeg: 75 });
    expect(bloco.exercicios[0]).toMatchObject({
      exercicioNome: "Supino reto com barra",
      repsMin: 6,
      repsMax: 10,
    });
  });

  it("detalhe recusa reps inválidas sem salvar", async () => {
    const ficha = await repos.fichas.criar("F");
    await abrirFicha(ficha.id);
    await fireEvent.press(await screen.findByRole("button", { name: "+ Adicionar exercício" }));
    await escolherNoSeletor("Agachamento livre");
    await fireEvent.changeText(screen.getByLabelText("Reps máximas de Agachamento livre"), "5");
    await fireEvent.press(screen.getByRole("button", { name: "Salvar" }));
    expect(await screen.findByText(/deve ser ≥ reps mín/)).toBeOnTheScreen();
    expect(await repos.fichas.listarBlocos(ficha.id)).toEqual([]);
  });

  it("+ Composto: adiciona um exercício junto com o bloco (só reps)", async () => {
    const ficha = await repos.fichas.criar("F");
    const [a] = await repos.exercicios.listar();
    await blocoSimples(ficha.id, a.id);
    await abrirFicha(ficha.id);

    await fireEvent.press(
      await screen.findByRole("button", { name: "Adicionar exercício junto com o bloco 1" }),
    );
    await escolherNoSeletor("Tríceps testa");
    // Séries/descanso são do bloco: aparecem só como informação.
    expect(screen.queryByLabelText("Séries")).toBeNull();
    expect(screen.getByText(/vira bi-set/)).toBeOnTheScreen();
    expect(screen.getByText(/3 séries · descanso 1:00/)).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText("Reps mínimas de Tríceps testa"), "12");
    await fireEvent.changeText(screen.getByLabelText("Reps máximas de Tríceps testa"), "15");
    await fireEvent.press(screen.getByRole("button", { name: "Adicionar ao composto" }));

    const cartao = await screen.findByTestId("bloco-1");
    expect(await within(cartao).findByText("Bloco 1 · Bi-set")).toBeOnTheScreen();
    expect(within(cartao).getByText("B. Tríceps testa")).toBeOnTheScreen();
    expect(within(cartao).getByText("12–15")).toBeOnTheScreen();
    expect(await estrutura(ficha.id)).toEqual([[a.nome, "Tríceps testa"]]);
  });

  it("arrastar um cartão grava a nova ordem", async () => {
    const ficha = await repos.fichas.criar("F");
    const [a, b, c] = await repos.exercicios.listar();
    for (const e of [a, b, c]) await blocoSimples(ficha.id, e.id);
    await abrirFicha(ficha.id);

    const lista = await screen.findByTestId("lista-arrastavel");
    const blocos = await repos.fichas.listarBlocos(ficha.id);
    // Simula soltar o 1º bloco na última posição.
    await fireEvent(lista, "dragEnd", { data: [blocos[1], blocos[2], blocos[0]], from: 0, to: 2 });

    await waitFor(async () => expect(await estrutura(ficha.id)).toEqual([[b.nome], [c.nome], [a.nome]]));
    expect(await within(await screen.findByTestId("bloco-1")).findByText(b.nome)).toBeOnTheScreen();
  });
});

describe("edição do bloco da ficha", () => {
  async function abrirEdicao(fichaId: number, numero = 1) {
    await abrirFicha(fichaId);
    await fireEvent.press(await screen.findByTestId(`bloco-${numero}`));
    return screen.findByTestId("tela-editar-bloco");
  }

  it("tocar no cartão abre a edição; Salvar grava séries, descanso e reps", async () => {
    const ficha = await repos.fichas.criar("F");
    const [a] = await repos.exercicios.listar();
    await blocoSimples(ficha.id, a.id);
    await abrirEdicao(ficha.id);
    // Aqui sim há campos: séries, descanso, reps mín. e máx.
    expect(screen.queryAllByDisplayValue(/.*/)).toHaveLength(4);

    await fireEvent.changeText(screen.getByLabelText("Séries"), "5");
    await fireEvent.changeText(screen.getByLabelText("Descanso"), "120");
    await fireEvent(screen.getByLabelText("Descanso"), "blur");
    expect(screen.getByLabelText("Descanso").props.value).toBe("2:00");
    await fireEvent.changeText(screen.getByLabelText(`Reps máximas de ${a.nome}`), "15");
    // Ainda não gravou: só no Salvar.
    expect((await repos.fichas.listarBlocos(ficha.id))[0].series).toBe(3);
    await fireEvent.press(screen.getByRole("button", { name: "Salvar" }));

    expect(await screen.findByText("5 × 8–15 · descanso 2:00")).toBeOnTheScreen();
    const [bloco] = await repos.fichas.listarBlocos(ficha.id);
    expect(bloco).toMatchObject({ series: 5, descansoSeg: 120 });
    expect(bloco.exercicios[0]).toMatchObject({ repsMin: 8, repsMax: 15 });
  });

  it("recusa valores inválidos sem salvar", async () => {
    const ficha = await repos.fichas.criar("F");
    const [a] = await repos.exercicios.listar();
    await blocoSimples(ficha.id, a.id);
    await abrirEdicao(ficha.id);

    await fireEvent.changeText(screen.getByLabelText("Séries"), "0");
    await fireEvent.press(screen.getByRole("button", { name: "Salvar" }));
    expect(await screen.findByText(/Séries: informe um número a partir de 1/)).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText("Séries"), "3");
    await fireEvent.changeText(screen.getByLabelText(`Reps máximas de ${a.nome}`), "6");
    await fireEvent.press(screen.getByRole("button", { name: "Salvar" }));
    expect(await screen.findByText(/deve ser ≥ reps mín/)).toBeOnTheScreen();
    expect((await repos.fichas.listarBlocos(ficha.id))[0].exercicios[0].repsMax).toBe(12);
  });

  it("no composto: move, separa e remove exercício (com confirmação)", async () => {
    const ficha = await repos.fichas.criar("F");
    const [a, b, c] = await repos.exercicios.listar();
    await repos.fichas.adicionarBloco(ficha.id, {
      series: 3,
      descansoSeg: 60,
      exercicios: [a, b, c].map((e) => ({ exercicioId: e.id, repsMin: 8, repsMax: 12 })),
    });
    await abrirEdicao(ficha.id);

    expect(screen.getByRole("button", { name: `Mover ${a.nome} para cima` })).toBeDisabled();
    await fireEvent.press(screen.getByRole("button", { name: `Mover ${a.nome} para baixo` }));
    expect(await screen.findByText(`A. ${b.nome}`)).toBeOnTheScreen();
    expect(await estrutura(ficha.id)).toEqual([[b.nome, a.nome, c.nome]]);

    await fireEvent.press(screen.getByRole("button", { name: `Separar ${c.nome} do composto` }));
    await waitFor(async () => expect(await estrutura(ficha.id)).toEqual([[b.nome, a.nome], [c.nome]]));

    const alerta = jest.spyOn(Alert, "alert");
    await fireEvent.press(await screen.findByRole("button", { name: `Remover ${a.nome}` }));
    const [titulo, , botoes] = alerta.mock.calls.at(-1)!;
    expect(titulo).toBe("Remover exercício?");
    expect(await estrutura(ficha.id)).toEqual([[b.nome, a.nome], [c.nome]]); // ainda não removeu
    await botoes!.find((x) => x.style === "destructive")!.onPress!();
    await waitFor(async () => expect(await estrutura(ficha.id)).toEqual([[b.nome], [c.nome]]));
  });

  it("+ Adicionar exercício ao composto volta para a edição do bloco", async () => {
    const ficha = await repos.fichas.criar("F");
    const [a] = await repos.exercicios.listar();
    await blocoSimples(ficha.id, a.id);
    await abrirEdicao(ficha.id);

    await fireEvent.press(screen.getByRole("button", { name: "+ Adicionar exercício ao composto" }));
    await escolherNoSeletor("Agachamento livre");
    await fireEvent.press(screen.getByRole("button", { name: "Adicionar ao composto" }));

    expect(await screen.findByText("B. Agachamento livre")).toBeOnTheScreen();
    expect(screen.getByTestId("tela-editar-bloco")).toBeOnTheScreen();
    expect(await estrutura(ficha.id)).toEqual([[a.nome, "Agachamento livre"]]);
  });

  it("remove o bloco com confirmação e volta para a ficha", async () => {
    const ficha = await repos.fichas.criar("F");
    const [a] = await repos.exercicios.listar();
    await blocoSimples(ficha.id, a.id);
    await abrirEdicao(ficha.id);

    const alerta = jest.spyOn(Alert, "alert");
    await fireEvent.press(screen.getByRole("button", { name: "Remover bloco" }));
    expect(alerta.mock.calls.at(-1)![0]).toBe("Remover bloco?");
    await alerta.mock.calls.at(-1)![2]!.find((x) => x.style === "destructive")!.onPress!();

    expect(await screen.findByText(/Ficha vazia/)).toBeOnTheScreen();
    expect(await repos.fichas.listarBlocos(ficha.id)).toEqual([]);
  });
});
