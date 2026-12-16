import { act, fireEvent, render } from "@testing-library/react-native";
import { renderRouter, screen, testRouter } from "expo-router/testing-library";
import type { ReactNode } from "react";
import { Alert } from "react-native";

import { ErrorBoundary } from "@/app/_layout";
import { EstadoVazio } from "@/components/EstadoVazio";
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
let alerta: jest.SpyInstance;
beforeEach(async () => {
  mockDb = await createTestDb({ seed: false });
  repos = createRepos(mockDb);
  alerta = jest.spyOn(Alert, "alert");
  // Os erros simulados são logados de propósito: silencia no teste.
  jest.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  mockDb.close();
  jest.restoreAllMocks();
});

const APP_DIR = "./src/app";
type Botao = { text?: string; style?: string; onPress?: () => unknown };
const ultimosBotoes = (): Botao[] => alerta.mock.calls.at(-1)[2];

/** Faz o banco falhar (como o SQLite falharia) nos comandos que casam com `padrao`. */
function falharSql(metodo: "run" | "all" | "get", padrao: RegExp, vezes = Infinity) {
  const original = mockDb[metodo].bind(mockDb) as (sql: string, params?: unknown[]) => Promise<unknown>;
  let restantes = vezes;
  jest.spyOn(mockDb, metodo).mockImplementation(((sql: string, params?: unknown[]) => {
    if (padrao.test(sql) && restantes > 0) {
      restantes--;
      return Promise.reject(new Error("SQLITE_IOERR: disk I/O error"));
    }
    return original(sql, params);
  }) as never);
}

describe("EstadoVazio", () => {
  it("mostra título, mensagem e a ação sugerida", async () => {
    const onPress = jest.fn();
    const r = await render(
      <EstadoVazio titulo="Nada aqui" mensagem="Crie algo." acao={{ label: "Criar", onPress }} />,
    );
    expect(r.getByText("Nada aqui")).toBeOnTheScreen();
    expect(r.getByText("Crie algo.")).toBeOnTheScreen();
    await fireEvent.press(r.getByRole("button", { name: "Criar" }));
    expect(onPress).toHaveBeenCalled();
  });
});

describe("estados vazios das telas", () => {
  it("aba Treinar sem fichas sugere criar a primeira (abre o diálogo de nome)", async () => {
    await renderRouter(APP_DIR);
    expect(await screen.findByTestId("fichas-vazio")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("vazio-criar-ficha"));
    expect(await screen.findByText("Nova ficha")).toBeOnTheScreen();
    expect(screen.getByTestId("campo-nome")).toBeOnTheScreen();
  });

  it("ficha sem blocos explica como adicionar", async () => {
    const f = await repos.fichas.criar("Vazia");
    await renderRouter(APP_DIR, { initialUrl: `/ficha/${f.id}` });
    expect(await screen.findByTestId("ficha-vazia")).toHaveTextContent(/Adicionar exercício/);
  });

  it("treino sem blocos explica como adicionar", async () => {
    await repos.treinos.iniciarVazio("Livre");
    await renderRouter(APP_DIR, { initialUrl: "/treino" });
    expect(await screen.findByTestId("treino-sem-blocos")).toBeOnTheScreen();
    expect(screen.getByText("Adicione o primeiro exercício para começar.")).toBeOnTheScreen();
  });

  it("catálogo: busca sem resultado oferece limpar a busca; catálogo vazio oferece cadastrar", async () => {
    await renderRouter(APP_DIR, { initialUrl: "/exercicios" });
    expect(await screen.findByTestId("catalogo-vazio")).toBeOnTheScreen();

    await repos.exercicios.criar({ nome: "Supino reto", grupoMuscular: "Peito" });
    await testRouter.push("/historico");
    await testRouter.push("/exercicios");
    expect(await screen.findByText("Supino reto")).toBeOnTheScreen();

    await fireEvent.changeText(screen.getByLabelText("Buscar exercício"), "agachamento");
    expect(screen.getByTestId("catalogo-sem-resultado")).toHaveTextContent(/agachamento/);
    await fireEvent.press(screen.getByTestId("limpar-busca"));
    expect(screen.getByText("Supino reto")).toBeOnTheScreen();
    expect(screen.getByLabelText("Buscar exercício").props.value).toBe("");
  });

  it("histórico vazio leva para a aba Treinar", async () => {
    await renderRouter(APP_DIR, { initialUrl: "/historico" });
    expect(await screen.findByTestId("historico-vazio")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("ir-para-treinar"));
    expect(screen).toHavePathname("/");
  });
});

describe("erros do banco", () => {
  it("falha ao apagar ficha mostra alerta amigável e mantém a ficha", async () => {
    const f = await repos.fichas.criar("Treino A");
    await renderRouter(APP_DIR, { initialUrl: `/ficha/${f.id}` });
    await fireEvent.press(await screen.findByRole("button", { name: "Apagar ficha" }));
    expect(alerta.mock.calls.at(-1)[0]).toBe("Apagar ficha?");

    falharSql("run", /DELETE FROM fichas/);
    await act(async () => {
      await ultimosBotoes().find((b) => b.style === "destructive")!.onPress!();
    });

    expect(alerta).toHaveBeenLastCalledWith(
      "Não deu certo",
      "Não foi possível concluir a ação. Tente de novo.",
    );
    expect(await screen.findByTestId("tela-ficha")).toBeOnTheScreen();
    expect((await repos.fichas.listar()).map((f) => f.nome)).toEqual(["Treino A"]);
  });

  it("falha ao concluir série avisa e não registra; falha ao finalizar fica na tela", async () => {
    const ex = await repos.exercicios.criar({ nome: "Supino", grupoMuscular: "Peito" });
    const t = await repos.treinos.iniciarVazio("Livre");
    await repos.treinos.adicionarBloco(t.id, {
      series: 2,
      descansoSeg: 60,
      exercicios: [{ exercicioId: ex.id, repsMin: 8, repsMax: 12 }],
    });
    await renderRouter(APP_DIR, { initialUrl: "/treino" });

    falharSql("run", /INSERT INTO series/, 1);
    await fireEvent.press(await screen.findByTestId("concluir-serie"));
    expect(alerta).toHaveBeenLastCalledWith("Não deu certo", expect.any(String));
    expect(await screen.findByTestId("concluir-serie")).toBeEnabled();
    expect(screen.getByTestId("serie-atual")).toHaveTextContent("Série 1 de 2");
    expect(screen.queryByTestId("timer")).toBeNull(); // sem descanso se não salvou

    falharSql("run", /UPDATE treinos SET fim/);
    await fireEvent.press(screen.getByTestId("finalizar-treino"));
    await act(async () => {
      await ultimosBotoes().find((b) => b.text === "Finalizar")!.onPress!();
    });
    expect(alerta).toHaveBeenLastCalledWith("Não deu certo", expect.any(String));
    expect(screen).toHavePathname("/treino");
    expect(await repos.treinos.buscarEmAndamento()).not.toBeNull();
  });

  it("falha ao carregar o histórico mostra erro com Tentar de novo", async () => {
    await renderRouter(APP_DIR);
    await screen.findByTestId("fichas-vazio");
    falharSql("all", /FROM treinos/, 1);
    await fireEvent.press(screen.getByText("Histórico"));

    expect(await screen.findByText("Não foi possível carregar o histórico")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("tentar-de-novo"));
    expect(await screen.findByTestId("historico-vazio")).toBeOnTheScreen();
  });
});

describe("ErrorBoundary da raiz", () => {
  it("mostra a mensagem e tenta de novo", async () => {
    const retry = jest.fn(async () => {});
    const r = await render(<ErrorBoundary error={new Error("boom")} retry={retry} />);
    expect(r.getByText("Algo deu errado")).toBeOnTheScreen();
    expect(r.getByText(/Detalhe: boom/)).toBeOnTheScreen();
    await fireEvent.press(r.getByRole("button", { name: "Tentar de novo" }));
    expect(retry).toHaveBeenCalled();
  });
});
