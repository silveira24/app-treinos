import {
  ajustarCarga,
  ajustarReps,
  arredondarCarga,
  formatarCarga,
  lerCarga,
  PASSO_CARGA,
} from "@/features/treino/carga";
import { formatarFaixa, referenciaSerie, serieAnterior } from "@/features/treino/referencia";

describe("carga (kg, passo 0,5)", () => {
  it("passo é 0,5 e −/+ soma meio quilo", () => {
    expect(PASSO_CARGA).toBe(0.5);
    expect(ajustarCarga(20, 1)).toBe(20.5);
    expect(ajustarCarga(20, -1)).toBe(19.5);
    expect(ajustarCarga(12.5, 3)).toBe(14);
  });

  it("não fica negativa", () => {
    expect(ajustarCarga(0, -1)).toBe(0);
    expect(ajustarCarga(0.5, -2)).toBe(0);
  });

  it("arredonda para o múltiplo de 0,5 mais próximo", () => {
    expect(arredondarCarga(12.3)).toBe(12.5);
    expect(arredondarCarga(12.2)).toBe(12);
    expect(arredondarCarga(-3)).toBe(0);
  });

  it("lê vírgula ou ponto e ignora espaços", () => {
    expect(lerCarga("12,5")).toBe(12.5);
    expect(lerCarga("12.5")).toBe(12.5);
    expect(lerCarga(" 20 ")).toBe(20);
    expect(lerCarga("0")).toBe(0);
    expect(lerCarga("7,")).toBe(7);
    expect(lerCarga(",5")).toBe(0.5);
    expect(lerCarga("12,3")).toBe(12.5);
  });

  it("rejeita texto inválido", () => {
    for (const t of ["", "  ", "abc", "-5", "1,2,3", "12kg", "1e3", "5000"]) {
      expect(lerCarga(t)).toBeNull();
    }
  });

  it("formata no padrão brasileiro", () => {
    expect(formatarCarga(20)).toBe("20");
    expect(formatarCarga(12.5)).toBe("12,5");
    expect(formatarCarga(0)).toBe("0");
  });

  it("reps: −/+ de 1 sem ficar negativa", () => {
    expect(ajustarReps(10, 1)).toBe(11);
    expect(ajustarReps(10, -1)).toBe(9);
    expect(ajustarReps(0, -1)).toBe(0);
  });
});

describe("referência da série (última carga / reps)", () => {
  const base = { repsMin: 8, repsMax: 12, ultima: null, feitasNoTreino: [], numero: 1 };

  it("sem histórico nem série no treino: reps = máximo da faixa, carga 0", () => {
    expect(referenciaSerie(base)).toEqual({ reps: 12, cargaKg: 0 });
  });

  it("usa a última carga e reps de treinos finalizados", () => {
    expect(referenciaSerie({ ...base, ultima: { reps: 10, cargaKg: 22.5 } })).toEqual({
      reps: 10,
      cargaKg: 22.5,
    });
  });

  it("a série anterior do mesmo treino tem prioridade sobre a última vez", () => {
    expect(
      referenciaSerie({
        ...base,
        ultima: { reps: 10, cargaKg: 20 },
        feitasNoTreino: [{ numero: 1, reps: 9, cargaKg: 25 }],
        numero: 2,
      }),
    ).toEqual({ reps: 9, cargaKg: 25 });
  });

  it("só considera séries anteriores ao número pedido", () => {
    const feitas = [
      { numero: 3, reps: 6, cargaKg: 30 },
      { numero: 1, reps: 10, cargaKg: 20 },
    ];
    expect(referenciaSerie({ ...base, feitasNoTreino: feitas, numero: 2 })).toEqual({
      reps: 10,
      cargaKg: 20,
    });
    expect(referenciaSerie({ ...base, feitasNoTreino: feitas, numero: 1 })).toEqual({
      reps: 12,
      cargaKg: 0,
    });
    expect(serieAnterior(feitas, 4)).toEqual(feitas[0]);
    expect(serieAnterior([], 2)).toBeNull();
  });

  it("formata a faixa alvo", () => {
    expect(formatarFaixa(8, 12)).toBe("8–12");
    expect(formatarFaixa(10, 10)).toBe("10");
  });
});
