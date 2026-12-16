/**
 * Ordem de execução das séries de um treino (lógica pura, sem React nem banco).
 *
 * Num bloco normal (1 exercício) as séries vão em sequência: A1, A2, A3.
 * Num composto (2+ exercícios) a execução alterna entre os exercícios a cada
 * rodada: A1 → B1, A2 → B2, A3 → B3. O número de séries é do bloco, então
 * todos os exercícios do bloco têm a mesma quantidade.
 */

/** O mínimo de um bloco que a ordem de execução precisa. */
export type BlocoExecucao = {
  series: number;
  exercicios: { id: number }[];
};

/** Uma série a fazer: qual exercício do treino (`treino_bloco_exercicios.id`) e qual número. */
export type PassoExecucao = {
  /** Índice do bloco no treino (0, 1, 2...). */
  blocoIndice: number;
  /** Índice do exercício dentro do bloco (0 = A, 1 = B...). */
  exercicioIndice: number;
  treinoBlocoExercicioId: number;
  /** Número da série (1, 2, 3...). */
  numero: number;
};

const LETRAS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

/** Letra do exercício no bloco: 0 → "A", 1 → "B"... */
export function letraExercicio(indice: number): string {
  return LETRAS[indice] ?? String(indice + 1);
}

/** Rótulo curto da série: "A1", "B2"... */
export function rotuloSerie(exercicioIndice: number, numero: number): string {
  return `${letraExercicio(exercicioIndice)}${numero}`;
}

/** Chave única de uma série dentro do treino (para mapas/conjuntos). */
export function chaveSerie(treinoBlocoExercicioId: number, numero: number): string {
  return `${treinoBlocoExercicioId}:${numero}`;
}

/** Ordem de execução de um bloco (rodada por rodada; alterna num composto). */
export function ordemDoBloco(bloco: BlocoExecucao, blocoIndice = 0): PassoExecucao[] {
  const passos: PassoExecucao[] = [];
  for (let numero = 1; numero <= bloco.series; numero++) {
    bloco.exercicios.forEach((e, exercicioIndice) => {
      passos.push({ blocoIndice, exercicioIndice, treinoBlocoExercicioId: e.id, numero });
    });
  }
  return passos;
}

/** Ordem de execução do treino inteiro: blocos em ordem, cada um com a sua ordem interna. */
export function ordemDoTreino(blocos: BlocoExecucao[]): PassoExecucao[] {
  return blocos.flatMap((b, i) => ordemDoBloco(b, i));
}

/**
 * Próxima série a fazer: a primeira, na ordem de execução, que ainda não foi feita.
 * `feitas` contém as chaves (`chaveSerie`) das séries já registradas.
 * Retorna `null` quando tudo foi feito (ou o treino está vazio).
 */
export function proximaPendente(blocos: BlocoExecucao[], feitas: ReadonlySet<string>): PassoExecucao | null {
  return (
    ordemDoTreino(blocos).find((p) => !feitas.has(chaveSerie(p.treinoBlocoExercicioId, p.numero))) ?? null
  );
}

/** Quantas séries o treino tem ao todo e quantas já foram feitas. */
export function progresso(
  blocos: BlocoExecucao[],
  feitas: ReadonlySet<string>,
): { feitas: number; total: number } {
  const ordem = ordemDoTreino(blocos);
  return {
    total: ordem.length,
    feitas: ordem.filter((p) => feitas.has(chaveSerie(p.treinoBlocoExercicioId, p.numero))).length,
  };
}

/** Se todas as séries do passo já foram feitas. */
function feito(p: PassoExecucao, feitas: ReadonlySet<string>): boolean {
  return feitas.has(chaveSerie(p.treinoBlocoExercicioId, p.numero));
}

/**
 * Próxima série pendente DENTRO de um bloco (na ordem do bloco, que alterna num
 * composto). `null` quando o bloco está completo (ou não tem séries).
 */
export function proximaDoBloco(
  bloco: BlocoExecucao,
  blocoIndice: number,
  feitas: ReadonlySet<string>,
): PassoExecucao | null {
  return ordemDoBloco(bloco, blocoIndice).find((p) => !feito(p, feitas)) ?? null;
}

/** Quantas séries o bloco tem e quantas já foram feitas. */
export function progressoDoBloco(
  bloco: BlocoExecucao,
  feitas: ReadonlySet<string>,
): { feitas: number; total: number } {
  return progresso([bloco], feitas);
}

/**
 * Índice do próximo bloco com série pendente depois de `depoisDe` (índice do
 * bloco atual). Se não houver depois, procura do começo (blocos pulados).
 * Nunca devolve o próprio `depoisDe`; `null` se nenhum outro bloco tem pendências.
 */
export function proximoBlocoPendente(
  blocos: BlocoExecucao[],
  depoisDe: number,
  feitas: ReadonlySet<string>,
): number | null {
  const n = blocos.length;
  for (let passo = 1; passo < n; passo++) {
    const i = (depoisDe + passo) % n;
    if (proximaDoBloco(blocos[i], i, feitas)) return i;
  }
  return null;
}
