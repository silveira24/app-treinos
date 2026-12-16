import { filtrarExercicios, normalizar } from "@/features/fichas/busca";
import { lerInteiro, validarDescanso, validarReps, validarSeries } from "@/features/fichas/validacao";

describe("validação dos campos da ficha", () => {
  it("lerInteiro aceita só dígitos", () => {
    expect(lerInteiro(" 12 ")).toBe(12);
    expect(lerInteiro("")).toBeNull();
    expect(lerInteiro("1.5")).toBeNull();
    expect(lerInteiro("-3")).toBeNull();
    expect(lerInteiro("abc")).toBeNull();
  });

  it("séries: 1 a 99", () => {
    expect(validarSeries("4")).toEqual({ ok: true, valor: 4 });
    expect(validarSeries("0").ok).toBe(false);
    expect(validarSeries("100").ok).toBe(false);
    expect(validarSeries("").ok).toBe(false);
  });

  it("descanso: 0 a 3600", () => {
    expect(validarDescanso("0")).toEqual({ ok: true, valor: 0 });
    expect(validarDescanso("90")).toEqual({ ok: true, valor: 90 });
    expect(validarDescanso("3601").ok).toBe(false);
    expect(validarDescanso("x").ok).toBe(false);
  });

  it("reps: mín ≥ 1 e máx ≥ mín", () => {
    expect(validarReps("8", "12")).toEqual({ ok: true, valor: { repsMin: 8, repsMax: 12 } });
    expect(validarReps("10", "10")).toEqual({ ok: true, valor: { repsMin: 10, repsMax: 10 } });
    expect(validarReps("0", "10")).toMatchObject({ ok: false, erro: expect.stringMatching(/mín/) });
    expect(validarReps("12", "8")).toMatchObject({ ok: false, erro: expect.stringMatching(/máx/) });
    expect(validarReps("8", "").ok).toBe(false);
  });
});

describe("busca de exercícios", () => {
  const lista = [
    { nome: "Supino reto", grupoMuscular: "Peito" },
    { nome: "Elevação lateral", grupoMuscular: "Ombros" },
    { nome: "Rosca direta", grupoMuscular: "Bíceps" },
  ];

  it("normaliza acentos e maiúsculas", () => {
    expect(normalizar("  ElevAÇÃO ")).toBe("elevacao");
  });

  it("filtra por nome ou grupo, ignorando acentos", () => {
    expect(filtrarExercicios(lista, "elevacao").map((e) => e.nome)).toEqual(["Elevação lateral"]);
    expect(filtrarExercicios(lista, "BICEPS").map((e) => e.nome)).toEqual(["Rosca direta"]);
    expect(filtrarExercicios(lista, "  ")).toHaveLength(3);
    expect(filtrarExercicios(lista, "xyz")).toEqual([]);
  });
});
