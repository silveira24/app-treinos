import { fireEvent, waitFor } from "@testing-library/react-native";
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

/** Espera o exercício da vez na tela (ex.: "Supino", "A. Rosca"). */
const exercicio = async (nome: string) =>
  waitFor(() => expect(screen.getByTestId("exercicio-atual")).toHaveTextContent(nome));
const serie = async (texto: string) =>
  waitFor(() => expect(screen.getByTestId("serie-atual")).toHaveTextContent(texto));
const carga = () => screen.getByTestId("carga").props.value;

/** Abre o treino em andamento direto na rota /treino. */
async function abrirTreino() {
  await renderRouter(APP_DIR, { initialUrl: "/treino" });
  await screen.findByTestId("tela-treino");
}

/** Conclui a série da vez e espera o banco/tela atualizarem. */
async function concluir() {
  const contador = () => String(screen.getByTestId("abrir-exercicios").props.accessibilityLabel);
  const antes = Number(/, (\d+) de/.exec(contador())![1]);
  await fireEvent.press(screen.getByTestId("concluir-serie"));
  await waitFor(() => expect(contador()).toContain(`, ${antes + 1} de`));
}

describe("tela do treino", () => {
  it("inicia a partir da ficha e mostra só o exercício da vez, com alvo, última carga e cronômetro", async () => {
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
    await exercicio("Supino");
    expect(screen.getByTestId("posicao-bloco")).toHaveTextContent("Exercício 1 de 2");
    expect(screen.getByTestId("alvo-ultima")).toHaveTextContent(/Alvo 8–12 reps · Última: 42,5 kg × 9/);
    expect(screen.getByTestId("serie-atual")).toHaveTextContent("Série 1 de 2");
    expect(carga()).toBe("42,5");
    expect(screen.getByTestId("reps")).toHaveTextContent("9");
    expect(screen.getByTestId("cronometro")).toHaveTextContent(/^\d{2}:\d{2}$/);
    expect(screen.getByTestId("abrir-exercicios")).toHaveTextContent("Exercícios · 0/6 séries");
    // Os outros blocos não aparecem na tela (só na lista).
    expect(screen.queryByText(/Rosca/)).toBeNull();
    expect(screen.queryByTestId("bloco-2")).toBeNull();
  });

  it("concluir série salva na hora, inicia o descanso e passa para a próxima; a bolinha desfaz", async () => {
    const { ficha } = await montarFicha();
    await repos.treinos.iniciarDeFicha(ficha.id);
    const alerta = jest.spyOn(Alert, "alert");
    await abrirTreino();

    await fireEvent.press(screen.getByTestId("reps-mais"));
    await fireEvent.changeText(screen.getByTestId("carga"), "40,5");
    await fireEvent.press(screen.getByTestId("carga-menos"));
    await fireEvent.press(screen.getByTestId("carga-mais"));
    await fireEvent.press(screen.getByTestId("carga-mais"));
    expect(carga()).toBe("41");

    await concluir();
    expect(await seriesNoBanco()).toEqual(["Supino#1 13×41"]);
    await serie("Série 2 de 2");
    expect(carga()).toBe("41"); // a série seguinte herda a carga
    expect(await screen.findByTestId("timer")).toBeOnTheScreen();
    expect(screen.getByTestId("bolinha-b1-A1")).toHaveProp(
      "accessibilityLabel",
      "Desfazer Série 1: 13 reps × 41 kg",
    );

    // Desfazer pela bolinha: pede confirmação, apaga e os valores voltam aos campos.
    await fireEvent.press(screen.getByTestId("bolinha-b1-A1"));
    expect(alerta.mock.calls.at(-1)![0]).toBe("Desfazer série 1?");
    await confirmarAlerta(alerta);
    await serie("Série 1 de 2");
    expect(await seriesNoBanco()).toEqual([]);
    expect(carga()).toBe("41");
    expect(screen.getByTestId("reps")).toHaveTextContent("13");
  });

  it("recusa carga inválida sem salvar", async () => {
    const { ficha } = await montarFicha();
    await repos.treinos.iniciarDeFicha(ficha.id);
    const alerta = jest.spyOn(Alert, "alert");
    await abrirTreino();

    await fireEvent.changeText(screen.getByTestId("carga"), "abc");
    await fireEvent.press(screen.getByTestId("concluir-serie"));
    expect(alerta).toHaveBeenCalledWith("Carga inválida", expect.any(String));
    expect(await seriesNoBanco()).toEqual([]);
  });

  it("ao terminar as séries vai sozinho para o próximo; no composto alterna A → B e descansa no fim da rodada", async () => {
    const { ficha } = await montarFicha();
    await repos.treinos.iniciarDeFicha(ficha.id);
    await abrirTreino();

    await concluir();
    await concluir();
    await exercicio("A. Rosca");
    expect(screen.getByTestId("posicao-bloco")).toHaveTextContent("Exercício 2 de 2 · Bi-set");
    expect(screen.getByText("Bi-set com B. Tríceps")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("timer-pular"));

    await concluir();
    await exercicio("B. Tríceps");
    expect(screen.queryByTestId("timer")).toBeNull(); // A1 não descansa
    await serie("Série 1 de 2");

    await concluir();
    expect(await screen.findByTestId("timer")).toBeOnTheScreen(); // fim da rodada
    await exercicio("A. Rosca");
    await serie("Série 2 de 2");
    expect(await seriesNoBanco()).toEqual([
      "Supino#1 12×0",
      "Supino#2 12×0",
      "Rosca#1 12×0",
      "Tríceps#1 15×0",
    ]);

    await concluir();
    await concluir();
    expect(await screen.findByTestId("treino-completo")).toBeOnTheScreen();
    expect(screen.getByTestId("bloco-completo")).toBeOnTheScreen();
    expect(screen.getByTestId("pular-exercicio")).toBeDisabled();
  });

  it("pular exercício e a lista levam a qualquer bloco", async () => {
    const { ficha } = await montarFicha();
    await repos.treinos.iniciarDeFicha(ficha.id);
    await abrirTreino();

    await fireEvent.press(screen.getByTestId("pular-exercicio"));
    await exercicio("A. Rosca");
    // Do último, volta ao primeiro (ainda pendente).
    await fireEvent.press(screen.getByTestId("pular-exercicio"));
    await exercicio("Supino");
    await concluir();

    await fireEvent.press(screen.getByTestId("abrir-exercicios"));
    expect(await screen.findByTestId("folha-exercicios")).toBeOnTheScreen();
    expect(screen.getByTestId("progresso-bloco-1")).toHaveTextContent("1/2");
    expect(screen.getByTestId("progresso-bloco-2")).toHaveTextContent("0/4");
    await fireEvent.press(screen.getByTestId("ir-bloco-2"));
    expect(screen.queryByTestId("folha-exercicios")).toBeNull();
    await exercicio("A. Rosca");

    // Concluir no bloco 2 não puxa de volta para o 1.
    await concluir();
    await exercicio("B. Tríceps");
  });

  it("Editar bloco: muda séries/descanso/reps e confirma antes de apagar séries registradas", async () => {
    const { ficha } = await montarFicha();
    await repos.treinos.iniciarDeFicha(ficha.id);
    const alerta = jest.spyOn(Alert, "alert");
    await abrirTreino();

    // +1 série, descanso +15 s e reps 6–8.
    await fireEvent.press(screen.getByTestId("editar-bloco"));
    await screen.findByTestId("tela-editar-bloco");
    await fireEvent.press(screen.getByRole("button", { name: "Mais uma série" }));
    await fireEvent.press(screen.getByRole("button", { name: "Mais 15 segundos de descanso" }));
    await fireEvent.changeText(screen.getByLabelText("Reps mínimas de Supino"), "6");
    await fireEvent.changeText(screen.getByLabelText("Reps máximas de Supino"), "8");
    await fireEvent.press(screen.getByRole("button", { name: "Salvar" }));
    await screen.findByTestId("tela-treino");
    await serie("Série 1 de 3");
    expect(screen.getByTestId("alvo-ultima")).toHaveTextContent(/Alvo 6–8 reps/);

    // Conclui 2 e reduz para 1 série: pede confirmação (1 registro some).
    await concluir();
    await concluir();
    await fireEvent.press(screen.getByTestId("editar-bloco"));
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
    expect(await screen.findByTestId("bloco-completo")).toBeOnTheScreen();
    expect(screen.queryByTestId("bolinha-b1-A2")).toBeNull();
    expect(await seriesNoBanco()).toEqual(["Supino#1 8×0"]);

    // A ficha não muda.
    const f = await repos.fichas.listarBlocos(ficha.id);
    expect(f.map((b) => [b.series, b.descansoSeg, b.exercicios[0].repsMin])).toEqual([
      [2, 90, 8],
      [2, 60, 10],
    ]);
  });

  it("adiciona exercício pela lista e reorganiza blocos pela edição", async () => {
    const { ficha } = await montarFicha();
    await repos.treinos.iniciarDeFicha(ficha.id);
    const alerta = jest.spyOn(Alert, "alert");
    await abrirTreino();

    // Novo bloco: lista → seletor (toque único) → detalhe → Salvar.
    await fireEvent.press(screen.getByTestId("abrir-exercicios"));
    await fireEvent.press(await screen.findByTestId("adicionar-exercicio"));
    await fireEvent.press(await screen.findByRole("button", { name: "Rosca" }));
    await fireEvent.press(await screen.findByRole("button", { name: "Salvar" }));
    await screen.findByTestId("tela-treino");
    await exercicio("Supino"); // continua no exercício em que estava
    await fireEvent.press(screen.getByTestId("abrir-exercicios"));
    expect(await screen.findByTestId("progresso-bloco-3")).toHaveTextContent("0/3");

    // Bloco 2 (bi-set): tira o tríceps (com confirmação) e junta o supino.
    await fireEvent.press(screen.getByTestId("ir-bloco-2"));
    await exercicio("A. Rosca");
    await fireEvent.press(screen.getByTestId("editar-bloco"));
    await screen.findByTestId("tela-editar-bloco");
    await fireEvent.press(screen.getByRole("button", { name: "Remover Tríceps" }));
    await confirmarAlerta(alerta);
    await waitFor(() => expect(screen.queryByText("B. Tríceps")).toBeNull()); // deixou de ser bi-set
    await fireEvent.press(screen.getByRole("button", { name: "+ Adicionar exercício ao composto" }));
    await fireEvent.press(await screen.findByRole("button", { name: "Supino" }));
    await fireEvent.press(await screen.findByRole("button", { name: "Adicionar ao composto" }));
    expect(await screen.findByText("B. Supino")).toBeOnTheScreen();

    // Move o bloco para cima e volta ao treino: a tela segue o bloco (agora o 1º).
    await fireEvent.press(screen.getByTestId("subir-bloco"));
    await waitFor(() => expect(screen.getByTestId("subir-bloco")).toBeDisabled());
    await testRouter.back();
    await screen.findByTestId("tela-treino");
    await exercicio("A. Rosca");
    expect(screen.getByTestId("posicao-bloco")).toHaveTextContent("Exercício 1 de 3 · Bi-set");

    // Remove o último bloco (com confirmação) pela edição.
    await fireEvent.press(screen.getByTestId("abrir-exercicios"));
    await fireEvent.press(await screen.findByTestId("ir-bloco-3"));
    await fireEvent.press(screen.getByTestId("editar-bloco"));
    await fireEvent.press(await screen.findByTestId("remover-bloco"));
    await confirmarAlerta(alerta);
    await screen.findByTestId("tela-treino");
    await exercicio("A. Rosca"); // o bloco sumiu: volta para o da próxima série pendente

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
    await screen.findByTestId("tela-treino");
    await concluir();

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

  it("descarta pela lista, com confirmação, apagando o treino e as séries", async () => {
    const { ficha } = await montarFicha();
    await repos.treinos.iniciarDeFicha(ficha.id);
    const alerta = jest.spyOn(Alert, "alert");
    await abrirTreino();
    await concluir();

    await fireEvent.press(screen.getByTestId("abrir-exercicios"));
    await fireEvent.press(await screen.findByTestId("descartar-treino"));
    const botoes = alerta.mock.calls.at(-1)![2]!;
    await botoes.find((b) => b.text === "Descartar")!.onPress!();

    expect(await screen.findByText("+ Nova ficha")).toBeOnTheScreen();
    expect(await repos.treinos.buscarEmAndamento()).toBeNull();
    expect(await repos.treinos.listarFinalizados()).toEqual([]);
    expect(await seriesNoBanco()).toEqual([]);
  });

  it("ao abrir o app com treino em andamento, retoma direto na próxima série pendente", async () => {
    const { ficha } = await montarFicha();
    const t = await repos.treinos.iniciarDeFicha(ficha.id);
    const tbe = (await repos.treinos.buscarCompleto(t.id))!.blocos[0].exercicios[0];
    await repos.treinos.registrarSerie({ treinoBlocoExercicioId: tbe.id, numero: 1, reps: 10, cargaKg: 50 });

    await renderRouter(APP_DIR);

    expect(await screen.findByTestId("tela-treino")).toBeOnTheScreen();
    expect(screen).toHavePathname("/treino");
    await exercicio("Supino");
    await serie("Série 2 de 2");
    expect(screen.getByTestId("bolinha-b1-A1")).toHaveProp(
      "accessibilityLabel",
      "Desfazer Série 1: 10 reps × 50 kg",
    );
    expect(carga()).toBe("50");
  });

  it("retoma no bloco seguinte se o primeiro já está completo", async () => {
    const { ficha } = await montarFicha();
    const t = await repos.treinos.iniciarDeFicha(ficha.id);
    const tbe = (await repos.treinos.buscarCompleto(t.id))!.blocos[0].exercicios[0];
    for (const numero of [1, 2]) {
      await repos.treinos.registrarSerie({ treinoBlocoExercicioId: tbe.id, numero, reps: 10, cargaKg: 50 });
    }
    await abrirTreino();
    await exercicio("A. Rosca");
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

    expect(await screen.findByTestId("treino-sem-blocos")).toBeOnTheScreen();
    expect(screen.getByTestId("cronometro")).toBeOnTheScreen();
    expect((await repos.treinos.buscarEmAndamento())?.nome).toBe("Braço extra");
  });
});
