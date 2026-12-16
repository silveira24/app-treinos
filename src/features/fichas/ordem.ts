/**
 * Lógica pura de ordenação e agrupamento das fichas.
 *
 * Usada pelo repositório (para calcular a nova `ordem` antes de gravar) e pelas
 * telas (para habilitar/desabilitar botões e rotular blocos compostos).
 */

export type Direcao = -1 | 1;

/** Se o item em `indice` pode andar `direcao` posições numa lista de `tamanho` itens. */
export function podeMover(tamanho: number, indice: number, direcao: Direcao): boolean {
  const destino = indice + direcao;
  return indice >= 0 && indice < tamanho && destino >= 0 && destino < tamanho;
}

/** Nova lista com o item em `indice` trocado de lugar com o vizinho (acima: -1; abaixo: +1). */
export function mover<T>(lista: readonly T[], indice: number, direcao: Direcao): T[] {
  if (!podeMover(lista.length, indice, direcao)) {
    throw new RangeError(`Não dá para mover o item ${indice} na direção ${direcao}.`);
  }
  const nova = [...lista];
  const destino = indice + direcao;
  [nova[indice], nova[destino]] = [nova[destino], nova[indice]];
  return nova;
}

/** Nova lista com `item` inserido logo depois da posição `indice`. */
export function inserirDepois<T>(lista: readonly T[], indice: number, item: T): T[] {
  if (indice < 0 || indice >= lista.length) {
    throw new RangeError(`Posição ${indice} fora da lista.`);
  }
  return [...lista.slice(0, indice + 1), item, ...lista.slice(indice + 1)];
}

/**
 * Junta o grupo em `indice` com o seguinte (o seguinte some).
 * Ex.: `[[a], [b, c], [d]]`, índice 0 → `[[a, b, c], [d]]`.
 */
export function agruparComProximo<T>(grupos: readonly (readonly T[])[], indice: number): T[][] {
  if (!podeMover(grupos.length, indice, 1)) {
    throw new RangeError("Não há bloco seguinte para agrupar.");
  }
  return [
    ...grupos.slice(0, indice).map((g) => [...g]),
    [...grupos[indice], ...grupos[indice + 1]],
    ...grupos.slice(indice + 2).map((g) => [...g]),
  ];
}

/**
 * Tira o item `indiceItem` do grupo `indiceGrupo` e o coloca num grupo próprio logo depois.
 * Ex.: `[[a, b, c]]`, grupo 0, item 1 → `[[a, c], [b]]`.
 */
export function desagrupar<T>(
  grupos: readonly (readonly T[])[],
  indiceGrupo: number,
  indiceItem: number,
): T[][] {
  const grupo = grupos[indiceGrupo];
  if (!grupo || indiceItem < 0 || indiceItem >= grupo.length) {
    throw new RangeError("Exercício fora do bloco.");
  }
  if (grupo.length < 2) throw new RangeError("Só dá para separar exercício de bloco composto.");
  const resto = grupo.filter((_, i) => i !== indiceItem);
  const copia = grupos.map((g) => [...g]);
  copia[indiceGrupo] = resto;
  return inserirDepois(copia, indiceGrupo, [grupo[indiceItem]]);
}

/** Rótulo do bloco pelo número de exercícios: `null` (normal), Bi-set, Tri-set ou Composto. */
export function tipoBloco(quantidadeExercicios: number): string | null {
  if (quantidadeExercicios <= 1) return null;
  if (quantidadeExercicios === 2) return "Bi-set";
  if (quantidadeExercicios === 3) return "Tri-set";
  return "Composto";
}

/** Se as duas listas têm os mesmos itens (sem repetição), em qualquer ordem. */
export function mesmosItens<T>(a: readonly T[], b: readonly T[]): boolean {
  if (a.length !== b.length) return false;
  const conjunto = new Set(a);
  return conjunto.size === a.length && new Set(b).size === b.length && b.every((x) => conjunto.has(x));
}
