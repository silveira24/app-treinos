import { Alert } from "react-native";

import { confirmarDestrutivo } from "@/lib/confirmar";
import { avisarErro, comErro, mensagemAmigavel, tentar, TITULO_ERRO } from "@/lib/erros";

let alerta: jest.SpyInstance;
let consoleErro: jest.SpyInstance;
beforeEach(() => {
  alerta = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  consoleErro = jest.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

type Botao = { text?: string; style?: string; onPress?: () => unknown };
const botoes = (): Botao[] => alerta.mock.calls.at(-1)[2];

describe("mensagemAmigavel", () => {
  it("mantém as mensagens do app (português)", () => {
    expect(mensagemAmigavel(new Error("O bloco precisa de pelo menos 1 série."))).toBe(
      "O bloco precisa de pelo menos 1 série.",
    );
    expect(mensagemAmigavel("Treino 3 não está em andamento.")).toBe("Treino 3 não está em andamento.");
  });

  it.each([
    new Error("SQLITE_CONSTRAINT: FOREIGN KEY constraint failed"),
    new Error("database is locked"),
    new TypeError("Cannot read properties of undefined (reading 'id')"),
    new Error(""),
    42,
    null,
  ])("troca erro técnico/desconhecido (%p) por texto genérico", (erro) => {
    expect(mensagemAmigavel(erro)).toBe("Não foi possível concluir a ação. Tente de novo.");
  });
});

describe("avisarErro / tentar / comErro", () => {
  it("avisarErro loga e mostra alerta amigável", () => {
    const e = new Error("SQLITE_IOERR");
    avisarErro(e);
    expect(consoleErro).toHaveBeenCalledWith(expect.stringContaining(TITULO_ERRO), e);
    expect(alerta).toHaveBeenCalledWith(TITULO_ERRO, "Não foi possível concluir a ação. Tente de novo.");
  });

  it("tentar devolve o valor quando dá certo, sem alerta", async () => {
    await expect(tentar(async () => 7)).resolves.toEqual({ ok: true, valor: 7 });
    expect(alerta).not.toHaveBeenCalled();
  });

  it("tentar captura rejeição e erro síncrono, sem rejeitar", async () => {
    await expect(tentar(() => Promise.reject(new Error("Ficha 9 não encontrada.")))).resolves.toEqual({
      ok: false,
    });
    expect(alerta).toHaveBeenLastCalledWith(TITULO_ERRO, "Ficha 9 não encontrada.");
    await expect(
      tentar(() => {
        throw new Error("falhou");
      }, "Erro ao salvar"),
    ).resolves.toEqual({ ok: false });
    expect(alerta).toHaveBeenLastCalledWith("Erro ao salvar", "falhou");
  });

  it("comErro embrulha um handler: repassa argumentos e indica sucesso", async () => {
    const fn = jest.fn(async (a: number, b: string) => {
      if (a < 0) throw new Error("negativo");
      return `${a}${b}`;
    });
    const handler = comErro(fn);
    await expect(handler(1, "x")).resolves.toBe(true);
    expect(fn).toHaveBeenCalledWith(1, "x");
    await expect(handler(-1, "x")).resolves.toBe(false);
    expect(alerta).toHaveBeenCalledTimes(1);
  });
});

describe("confirmarDestrutivo", () => {
  it("mostra Cancelar e o botão destrutivo; só confirma ao tocar nele", async () => {
    const onConfirmar = jest.fn();
    confirmarDestrutivo("Apagar ficha?", "Apagar \"A\"?", onConfirmar);

    expect(alerta).toHaveBeenCalledWith("Apagar ficha?", "Apagar \"A\"?", expect.any(Array));
    const [cancelar, apagar] = botoes();
    expect(cancelar).toEqual({ text: "Cancelar", style: "cancel" });
    expect(apagar.text).toBe("Apagar");
    expect(apagar.style).toBe("destructive");
    expect(onConfirmar).not.toHaveBeenCalled();

    await apagar.onPress!();
    expect(onConfirmar).toHaveBeenCalledTimes(1);
  });

  it("aceita outro rótulo para o botão", () => {
    confirmarDestrutivo("Descartar treino?", "...", () => {}, "Descartar");
    expect(botoes()[1]).toMatchObject({ text: "Descartar", style: "destructive" });
  });

  it("erro na ação confirmada vira alerta (sem promise rejeitada)", async () => {
    confirmarDestrutivo("Remover?", "...", async () => {
      throw new Error("Bloco 3 não encontrado.");
    });
    await expect(Promise.resolve(botoes()[1].onPress!())).resolves.toBeDefined();
    expect(alerta).toHaveBeenLastCalledWith(TITULO_ERRO, "Bloco 3 não encontrado.");
  });
});
