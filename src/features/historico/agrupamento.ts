/**
 * Volume e agrupamento do treino para exibição no histórico (lógica pura).
 *
 * Volume = soma de reps × carga (kg) das séries feitas.
 */
import { letraExercicio } from "@/features/treino/execucao";

/** O mínimo de uma série que o cálculo de volume precisa. */
export type SerieVolume = { reps: number; cargaKg: number };

/** Volume de um conjunto de séries: Σ reps × carga. */
export function volume(series: readonly SerieVolume[]): number {
  return series.reduce((total, s) => total + s.reps * s.cargaKg, 0);
}

/** O mínimo de um bloco do treino que a exibição precisa (compatível com `TreinoBloco`). */
export type BlocoHistorico = {
  id: number;
  ordem: number;
  exercicios: {
    id: number;
    exercicioNome: string;
    ordem: number;
    series: { id: number; numero: number; reps: number; cargaKg: number }[];
  }[];
};

export type SerieExibicao = { id: number; numero: number; reps: number; cargaKg: number };

export type ExercicioExibicao = {
  id: number;
  nome: string;
  /** "A", "B"... num composto; `null` num bloco normal. */
  letra: string | null;
  series: SerieExibicao[];
  volumeKg: number;
};

export type BlocoExibicao = {
  id: number;
  /** "Bi-set", "Tri-set", "Composto (4)"...; `null` num bloco normal. */
  rotulo: string | null;
  exercicios: ExercicioExibicao[];
  volumeKg: number;
};

/** Rótulo do bloco pelo nº de exercícios: 1 → null, 2 → "Bi-set", 3 → "Tri-set", 4+ → "Composto (n)". */
export function rotuloBloco(qtdExercicios: number): string | null {
  if (qtdExercicios <= 1) return null;
  if (qtdExercicios === 2) return "Bi-set";
  if (qtdExercicios === 3) return "Tri-set";
  return `Composto (${qtdExercicios})`;
}

/**
 * Organiza os blocos para a tela de detalhe: blocos e exercícios em ordem,
 * séries por número, letras A/B nos compostos e volume por exercício e bloco.
 * Blocos sem exercícios são omitidos.
 */
export function agruparParaExibicao(blocos: readonly BlocoHistorico[]): BlocoExibicao[] {
  return [...blocos]
    .sort((a, b) => a.ordem - b.ordem || a.id - b.id)
    .filter((b) => b.exercicios.length > 0)
    .map((b) => {
      const composto = b.exercicios.length > 1;
      const exercicios = [...b.exercicios]
        .sort((x, y) => x.ordem - y.ordem || x.id - y.id)
        .map((e, i): ExercicioExibicao => {
          const series = [...e.series]
            .sort((x, y) => x.numero - y.numero)
            .map(({ id, numero, reps, cargaKg }) => ({ id, numero, reps, cargaKg }));
          return {
            id: e.id,
            nome: e.exercicioNome,
            letra: composto ? letraExercicio(i) : null,
            series,
            volumeKg: volume(series),
          };
        });
      return {
        id: b.id,
        rotulo: rotuloBloco(exercicios.length),
        exercicios,
        volumeKg: exercicios.reduce((t, e) => t + e.volumeKg, 0),
      };
    });
}
