/**
 * Valores pré-preenchidos de uma série (reps e carga) — lógica pura.
 *
 * Regras, da fonte mais relevante para a menos:
 * - Carga: a série anterior do mesmo exercício neste treino (se você já ajustou a
 *   carga hoje, as próximas séries seguem); senão a última carga usada
 *   (`ultimaCarga`, de treinos finalizados); senão 0.
 * - Reps: a série anterior do mesmo exercício neste treino; senão as reps da última
 *   vez; senão o máximo da faixa alvo (`repsMax`).
 */

export type ValoresSerie = { reps: number; cargaKg: number };

export type EntradaReferencia = {
  repsMin: number;
  repsMax: number;
  /** Última série do exercício em treinos finalizados (ou `null` se nunca fez). */
  ultima: ValoresSerie | null;
  /** Séries já feitas deste exercício no treino atual. */
  feitasNoTreino: (ValoresSerie & { numero: number })[];
  /** Número da série a pré-preencher. */
  numero: number;
};

/** A série feita mais próxima antes de `numero` (a de maior número menor que ele). */
export function serieAnterior<T extends { numero: number }>(feitas: T[], numero: number): T | null {
  let melhor: T | null = null;
  for (const s of feitas) {
    if (s.numero < numero && (!melhor || s.numero > melhor.numero)) melhor = s;
  }
  return melhor;
}

/** Reps e carga sugeridas para a série. */
export function referenciaSerie(e: EntradaReferencia): ValoresSerie {
  const anterior = serieAnterior(e.feitasNoTreino, e.numero);
  return {
    reps: anterior?.reps ?? e.ultima?.reps ?? e.repsMax,
    cargaKg: anterior?.cargaKg ?? e.ultima?.cargaKg ?? 0,
  };
}

/** Faixa alvo para exibir: "8–12" (ou "10" se mínimo = máximo). */
export function formatarFaixa(repsMin: number, repsMax: number): string {
  return repsMin === repsMax ? String(repsMin) : `${repsMin}–${repsMax}`;
}
