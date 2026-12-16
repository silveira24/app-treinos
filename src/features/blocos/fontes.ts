/**
 * As telas de blocos (adicionar exercício, editar bloco) servem tanto à ficha
 * quanto ao treino em andamento. Esta "fonte" liga cada contexto ao repositório
 * certo, com a mesma forma de dados.
 */
import { useMemo } from "react";

import {
  useRepos,
  type FaixaDoExercicio,
  type NovoBloco,
  type NovoBlocoExercicio,
  type ParametrosBloco,
} from "@/db";
import type { Direcao } from "@/features/fichas/ordem";

export type Contexto = "ficha" | "treino";

export function lerContexto(valor: unknown): Contexto {
  return valor === "treino" ? "treino" : "ficha";
}

export type ExercicioEditavel = {
  id: number;
  exercicioId: number;
  exercicioNome: string;
  repsMin: number;
  repsMax: number;
  /** Números das séries já registradas (só no treino). */
  seriesFeitas: number[];
};

export type BlocoEditavel = {
  id: number;
  /** Ficha ou treino a que o bloco pertence. */
  donoId: number;
  /** Posição do bloco (0, 1, 2...) e total de blocos. */
  indice: number;
  total: number;
  series: number;
  descansoSeg: number;
  exercicios: ExercicioEditavel[];
};

export type FonteBlocos = {
  contexto: Contexto;
  buscarBloco(blocoId: number): Promise<BlocoEditavel | null>;
  adicionarBloco(donoId: number, bloco: NovoBloco): Promise<number>;
  adicionarExercicioAoBloco(blocoId: number, ex: NovoBlocoExercicio): Promise<number>;
  salvarBloco(blocoId: number, p: ParametrosBloco, faixas: FaixaDoExercicio[]): Promise<void>;
  moverExercicio(id: number, direcao: Direcao): Promise<void>;
  removerExercicio(id: number): Promise<void>;
  removerBloco(blocoId: number): Promise<void>;
  /** Só na ficha: separa o exercício do composto num bloco próprio. */
  desagrupar?: (id: number) => Promise<unknown>;
  /** Só no treino (na ficha, a ordem muda arrastando na lista). */
  moverBloco?: (blocoId: number, direcao: Direcao) => Promise<void>;
};

/** A fonte de blocos do contexto (ficha ou treino), ligada ao banco. */
export function useFonteBlocos(contexto: Contexto): FonteBlocos {
  const { fichas, treinos } = useRepos();
  return useMemo<FonteBlocos>(() => {
    if (contexto === "ficha") {
      return {
        contexto,
        async buscarBloco(blocoId) {
          const r = await fichas.buscarBloco(blocoId);
          if (!r) return null;
          return {
            id: r.bloco.id,
            donoId: r.fichaId,
            indice: r.indice,
            total: r.total,
            series: r.bloco.series,
            descansoSeg: r.bloco.descansoSeg,
            exercicios: r.bloco.exercicios.map((e) => ({ ...e, seriesFeitas: [] })),
          };
        },
        adicionarBloco: (donoId, bloco) => fichas.adicionarBloco(donoId, bloco),
        adicionarExercicioAoBloco: (blocoId, ex) => fichas.adicionarExercicioAoBloco(blocoId, ex),
        salvarBloco: (blocoId, p, faixas) => fichas.salvarBloco(blocoId, p, faixas),
        moverExercicio: (id, d) => fichas.moverExercicioNoBloco(id, d),
        removerExercicio: (id) => fichas.removerExercicioDoBloco(id),
        removerBloco: (blocoId) => fichas.removerBloco(blocoId),
        desagrupar: (id) => fichas.desagruparExercicio(id),
      };
    }
    return {
      contexto,
      async buscarBloco(blocoId) {
        const r = await treinos.buscarBloco(blocoId);
        if (!r) return null;
        return {
          id: r.bloco.id,
          donoId: r.treinoId,
          indice: r.indice,
          total: r.total,
          series: r.bloco.series,
          descansoSeg: r.bloco.descansoSeg,
          exercicios: r.bloco.exercicios.map((e) => ({
            id: e.id,
            exercicioId: e.exercicioId,
            exercicioNome: e.exercicioNome,
            repsMin: e.repsMin,
            repsMax: e.repsMax,
            seriesFeitas: e.series.map((s) => s.numero),
          })),
        };
      },
      adicionarBloco: (donoId, bloco) => treinos.adicionarBloco(donoId, bloco),
      adicionarExercicioAoBloco: (blocoId, ex) => treinos.adicionarExercicioAoBloco(blocoId, ex),
      salvarBloco: (blocoId, p, faixas) => treinos.salvarBloco(blocoId, p, faixas),
      moverExercicio: (id, d) => treinos.moverExercicioNoBloco(id, d),
      removerExercicio: (id) => treinos.removerExercicioDoBloco(id),
      removerBloco: (blocoId) => treinos.removerBloco(blocoId),
      moverBloco: (blocoId, d) => treinos.moverBloco(blocoId, d),
    };
  }, [contexto, fichas, treinos]);
}
