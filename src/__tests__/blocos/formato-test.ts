import {
  formatarDescanso,
  lerDescanso,
  passoDescanso,
  passoSeries,
  registrosPerdidos,
  resumoBloco,
  resumoFicha,
  textoDescanso,
  textoSeries,
} from "@/features/blocos/formato";
import { mesmosItens } from "@/features/fichas/ordem";
import { validarDescanso, validarParametros } from "@/features/fichas/validacao";

const ex = (repsMin: number, repsMax: number) => ({ repsMin, repsMax });

describe("formato dos blocos (funções puras)", () => {
  it("formatarDescanso em m:ss", () => {
    expect(formatarDescanso(90)).toBe("1:30");
    expect(formatarDescanso(45)).toBe("0:45");
    expect(formatarDescanso(0)).toBe("0:00");
    expect(formatarDescanso(600)).toBe("10:00");
    expect(formatarDescanso(-5)).toBe("0:00");
  });

  it("textoDescanso e textoSeries", () => {
    expect(textoDescanso(90)).toBe("descanso 1:30");
    expect(textoDescanso(0)).toBe("sem descanso");
    expect(textoSeries(1)).toBe("1 série");
    expect(textoSeries(3)).toBe("3 séries");
  });

  it("lerDescanso aceita segundos ou m:ss", () => {
    expect(lerDescanso("90")).toBe(90);
    expect(lerDescanso(" 1:30 ")).toBe(90);
    expect(lerDescanso("0:05")).toBe(5);
    expect(lerDescanso("2:00")).toBe(120);
    expect(lerDescanso("1:60")).toBeNull();
    expect(lerDescanso("1:5")).toBeNull();
    expect(lerDescanso("")).toBeNull();
    expect(lerDescanso("abc")).toBeNull();
    expect(lerDescanso("-10")).toBeNull();
  });

  it("passoDescanso soma em passos e respeita 0 e 60:00", () => {
    expect(passoDescanso("1:30", 15)).toBe("1:45");
    expect(passoDescanso("1:30", -15)).toBe("1:15");
    expect(passoDescanso("90", 15)).toBe("1:45");
    expect(passoDescanso("0:10", -15)).toBe("0:00");
    expect(passoDescanso("59:50", 15)).toBe("60:00");
    expect(passoDescanso("lixo", 15)).toBe("0:15");
  });

  it("passoSeries soma 1 e respeita 1 e 99", () => {
    expect(passoSeries("3", 1)).toBe("4");
    expect(passoSeries("1", -1)).toBe("1");
    expect(passoSeries("99", 1)).toBe("99");
    expect(passoSeries("", 1)).toBe("2");
  });

  it("resumoBloco: normal mostra séries × reps; composto só séries", () => {
    expect(resumoBloco({ series: 3, descansoSeg: 90, exercicios: [ex(8, 12)] })).toBe(
      "3 × 8–12 · descanso 1:30",
    );
    expect(resumoBloco({ series: 4, descansoSeg: 0, exercicios: [ex(10, 10)] })).toBe(
      "4 × 10 · sem descanso",
    );
    expect(resumoBloco({ series: 3, descansoSeg: 60, exercicios: [ex(8, 12), ex(10, 15)] })).toBe(
      "3 séries · descanso 1:00",
    );
  });

  it("resumoFicha conta exercícios e compostos", () => {
    expect(resumoFicha([])).toBe("Nenhum exercício");
    expect(resumoFicha([1])).toBe("1 exercício");
    expect(resumoFicha([1, 1, 2, 1])).toBe("5 exercícios · 1 bi-set");
    expect(resumoFicha([3, 2, 2, 4])).toBe("11 exercícios · 2 bi-sets · 1 tri-set · 1 composto");
  });

  it("registrosPerdidos conta séries feitas acima do novo total", () => {
    const exs = [{ seriesFeitas: [1, 2, 3] }, { seriesFeitas: [1, 3] }];
    expect(registrosPerdidos(exs, 3)).toBe(0);
    expect(registrosPerdidos(exs, 2)).toBe(2);
    expect(registrosPerdidos(exs, 1)).toBe(3);
  });

  it("mesmosItens compara conjuntos sem repetição", () => {
    expect(mesmosItens([1, 2, 3], [3, 1, 2])).toBe(true);
    expect(mesmosItens([1, 2, 3], [1, 2])).toBe(false);
    expect(mesmosItens([1, 2, 3], [1, 2, 2])).toBe(false);
    expect(mesmosItens([1, 2, 3], [1, 2, 4])).toBe(false);
    expect(mesmosItens([], [])).toBe(true);
  });

  it("validarDescanso aceita m:ss; validarParametros junta séries e descanso", () => {
    expect(validarDescanso("1:30")).toEqual({ ok: true, valor: 90 });
    expect(validarDescanso("60:00")).toEqual({ ok: true, valor: 3600 });
    expect(validarDescanso("60:01").ok).toBe(false);
    expect(validarDescanso("1:75").ok).toBe(false);
    expect(validarParametros("3", "1:30")).toEqual({ ok: true, valor: { series: 3, descansoSeg: 90 } });
    expect(validarParametros("0", "1:30")).toMatchObject({
      ok: false,
      erro: expect.stringMatching(/Séries/),
    });
    expect(validarParametros("3", "x")).toMatchObject({ ok: false, erro: expect.stringMatching(/Descanso/) });
  });
});
