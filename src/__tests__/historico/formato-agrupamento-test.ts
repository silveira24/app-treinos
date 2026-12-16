/**
 * @jest-environment node
 */
import { agruparParaExibicao, rotuloBloco, volume } from "@/features/historico/agrupamento";
import {
  formatarData,
  formatarDataHora,
  formatarDuracao,
  formatarHora,
  formatarQtdSeries,
  formatarVolume,
} from "@/features/historico/formato";

// Datas criadas no horário local (construtor com ano/mês/dia): o teste não depende do fuso do Jest.
const local = (a: number, m: number, d: number, h = 0, min = 0) => new Date(a, m - 1, d, h, min).getTime();
const MIN = 60_000;

describe("formatarData / formatarHora", () => {
  it("formata data com dia da semana e hora no padrão brasileiro", () => {
    const t = local(2026, 12, 16, 9, 5); // quarta-feira
    expect(formatarData(t)).toBe("qua, 16/12/2026");
    expect(formatarHora(t)).toBe("09:05");
    expect(formatarDataHora(t)).toBe("qua, 16/12/2026 · 09:05");
  });

  it("usa zero à esquerda e o dia da semana certo", () => {
    expect(formatarData(local(2027, 1, 3))).toBe("dom, 03/01/2027");
    expect(formatarData(local(2026, 8, 1))).toBe("sáb, 01/08/2026");
    expect(formatarHora(local(2026, 8, 1, 23, 59))).toBe("23:59");
  });
});

describe("formatarDuracao", () => {
  it.each([
    [65 * MIN, "1h 05min"],
    [45 * MIN, "45min"],
    [120 * MIN, "2h 00min"],
    [59 * MIN + 59_000, "59min"],
    [0, "0min"],
    [10 * 60 * MIN + 7 * MIN, "10h 07min"],
  ])("%d ms → %s", (ms, esperado) => {
    expect(formatarDuracao(ms)).toBe(esperado);
  });

  it("sem duração válida mostra travessão", () => {
    expect(formatarDuracao(null)).toBe("—");
    expect(formatarDuracao(undefined)).toBe("—");
    expect(formatarDuracao(-1)).toBe("—");
  });
});

describe("formatarVolume / formatarQtdSeries", () => {
  it.each([
    [0, "0 kg"],
    [800, "800 kg"],
    [1234.5, "1.234,5 kg"],
    [1000000, "1.000.000 kg"],
    [12.25, "12,3 kg"],
  ])("%d → %s", (kg, esperado) => {
    expect(formatarVolume(kg)).toBe(esperado);
  });

  it("singular e plural", () => {
    expect(formatarQtdSeries(0)).toBe("0 séries");
    expect(formatarQtdSeries(1)).toBe("1 série");
    expect(formatarQtdSeries(9)).toBe("9 séries");
  });
});

describe("volume", () => {
  it("soma reps × carga", () => {
    expect(volume([])).toBe(0);
    expect(
      volume([
        { reps: 10, cargaKg: 20 },
        { reps: 8, cargaKg: 22.5 },
        { reps: 12, cargaKg: 0 },
      ]),
    ).toBe(380);
  });
});

describe("rotuloBloco", () => {
  it("nomeia compostos pelo nº de exercícios", () => {
    expect(rotuloBloco(1)).toBeNull();
    expect(rotuloBloco(2)).toBe("Bi-set");
    expect(rotuloBloco(3)).toBe("Tri-set");
    expect(rotuloBloco(4)).toBe("Composto (4)");
  });
});

describe("agruparParaExibicao", () => {
  const serie = (id: number, numero: number, reps: number, cargaKg: number) => ({ id, numero, reps, cargaKg });

  it("ordena blocos, exercícios e séries; letras só nos compostos; volume por exercício e bloco", () => {
    const blocos = agruparParaExibicao([
      {
        id: 20,
        ordem: 1,
        exercicios: [
          { id: 202, exercicioNome: "Tríceps", ordem: 1, series: [serie(4, 1, 12, 10)] },
          { id: 201, exercicioNome: "Rosca", ordem: 0, series: [serie(5, 2, 10, 12), serie(3, 1, 10, 12)] },
        ],
      },
      {
        id: 10,
        ordem: 0,
        exercicios: [{ id: 101, exercicioNome: "Supino", ordem: 0, series: [serie(1, 1, 10, 40)] }],
      },
      { id: 30, ordem: 2, exercicios: [] },
    ]);

    expect(blocos.map((b) => b.id)).toEqual([10, 20]);
    expect(blocos[0]).toEqual({
      id: 10,
      rotulo: null,
      volumeKg: 400,
      exercicios: [{ id: 101, nome: "Supino", letra: null, volumeKg: 400, series: [serie(1, 1, 10, 40)] }],
    });
    expect(blocos[1].rotulo).toBe("Bi-set");
    expect(blocos[1].exercicios.map((e) => [e.letra, e.nome, e.volumeKg])).toEqual([
      ["A", "Rosca", 240],
      ["B", "Tríceps", 120],
    ]);
    expect(blocos[1].exercicios[0].series.map((s) => s.numero)).toEqual([1, 2]);
    expect(blocos[1].volumeKg).toBe(360);
  });

  it("exercício sem séries tem volume 0", () => {
    const [b] = agruparParaExibicao([
      { id: 1, ordem: 0, exercicios: [{ id: 1, exercicioNome: "Agachamento", ordem: 0, series: [] }] },
    ]);
    expect(b.exercicios[0]).toMatchObject({ series: [], volumeKg: 0 });
    expect(b.volumeKg).toBe(0);
  });
});
