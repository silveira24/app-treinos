import { fireEvent } from "@testing-library/react-native";
import { renderRouter, screen, testRouter } from "expo-router/testing-library";

// Usa as rotas reais de src/app (caminho relativo à raiz do projeto).
const APP_DIR = "./src/app";

describe("navegação", () => {
  it("abre na aba Treinar e mostra as três abas", async () => {
    await renderRouter(APP_DIR);

    expect(screen).toHavePathname("/");
    expect(screen.getByText("Suas fichas de treino aparecerão aqui.")).toBeOnTheScreen();
    expect(screen.getAllByText("Treinar").length).toBeGreaterThan(0);
    expect(screen.getByText("Histórico")).toBeOnTheScreen();
    expect(screen.getByText("Exercícios")).toBeOnTheScreen();
  });

  it("troca de aba ao tocar no botão da aba", async () => {
    await renderRouter(APP_DIR);

    await fireEvent.press(screen.getByText("Exercícios"));

    expect(await screen.findByText("O catálogo de exercícios aparecerá aqui.")).toBeOnTheScreen();
    expect(screen).toHavePathname("/exercicios");
  });

  it.each([
    ["/ficha/nova", "Ficha: nova"],
    ["/treino", "Nenhum treino em andamento."],
    ["/historico/42", "Treino: 42"],
  ])("abre a rota %s fora das abas", async (rota, texto) => {
    await renderRouter(APP_DIR);
    await testRouter.push(rota);

    expect(screen).toHavePathname(rota);
    expect(await screen.findByText(texto)).toBeOnTheScreen();
  });

  it("navega da aba Treinar para a edição de ficha pelo botão", async () => {
    await renderRouter(APP_DIR);

    await fireEvent.press(screen.getByText("Editar ficha (exemplo)"));

    expect(await screen.findByText("Ficha: nova")).toBeOnTheScreen();
    expect(screen).toHavePathname("/ficha/nova");
  });
});
