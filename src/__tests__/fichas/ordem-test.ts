import {
  agruparComProximo,
  desagrupar,
  inserirDepois,
  mover,
  podeMover,
  tipoBloco,
} from "@/features/fichas/ordem";

describe("ordem das fichas (funções puras)", () => {
  it("podeMover respeita as pontas", () => {
    expect(podeMover(3, 0, -1)).toBe(false);
    expect(podeMover(3, 0, 1)).toBe(true);
    expect(podeMover(3, 2, 1)).toBe(false);
    expect(podeMover(3, 2, -1)).toBe(true);
    expect(podeMover(1, 0, 1)).toBe(false);
    expect(podeMover(3, -1, 1)).toBe(false);
  });

  it("mover troca com o vizinho sem alterar a lista original", () => {
    const lista = ["a", "b", "c"];
    expect(mover(lista, 1, -1)).toEqual(["b", "a", "c"]);
    expect(mover(lista, 1, 1)).toEqual(["a", "c", "b"]);
    expect(lista).toEqual(["a", "b", "c"]);
    expect(() => mover(lista, 0, -1)).toThrow(RangeError);
    expect(() => mover(lista, 2, 1)).toThrow(RangeError);
  });

  it("inserirDepois", () => {
    expect(inserirDepois([1, 2, 3], 0, 9)).toEqual([1, 9, 2, 3]);
    expect(inserirDepois([1, 2, 3], 2, 9)).toEqual([1, 2, 3, 9]);
    expect(() => inserirDepois([1], 3, 9)).toThrow(RangeError);
  });

  it("agruparComProximo junta com o seguinte", () => {
    const grupos = [["a"], ["b", "c"], ["d"]];
    expect(agruparComProximo(grupos, 0)).toEqual([["a", "b", "c"], ["d"]]);
    expect(agruparComProximo(grupos, 1)).toEqual([["a"], ["b", "c", "d"]]);
    expect(grupos).toEqual([["a"], ["b", "c"], ["d"]]);
    expect(() => agruparComProximo(grupos, 2)).toThrow(RangeError);
  });

  it("desagrupar separa o item num grupo logo depois", () => {
    expect(desagrupar([["x"], ["a", "b", "c"], ["y"]], 1, 1)).toEqual([
      ["x"],
      ["a", "c"],
      ["b"],
      ["y"],
    ]);
    expect(desagrupar([["a", "b"]], 0, 0)).toEqual([["b"], ["a"]]);
    expect(() => desagrupar([["a"]], 0, 0)).toThrow(/composto/);
    expect(() => desagrupar([["a", "b"]], 0, 5)).toThrow(RangeError);
  });

  it("tipoBloco rotula compostos", () => {
    expect(tipoBloco(1)).toBeNull();
    expect(tipoBloco(2)).toBe("Bi-set");
    expect(tipoBloco(3)).toBe("Tri-set");
    expect(tipoBloco(4)).toBe("Composto");
  });
});
