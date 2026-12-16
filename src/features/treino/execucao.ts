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
