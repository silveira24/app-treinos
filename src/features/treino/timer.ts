/**
 * Timer de descanso (lógica pura, sem React).
 *
 * O timer guarda o HORÁRIO em que termina (`terminaEm`, epoch ms), não um
 * contador de ticks: o tempo restante é sempre `terminaEm - agora`. Assim ele
 * não atrasa se a tela travar, re-renderizar devagar ou o usuário trocar de tela.
 * Pausado, guarda quanto faltava (`restanteMs`) e, ao retomar, recalcula `terminaEm`.
 *
 * Todas as funções recebem `agora` (ms) por parâmetro: nos testes basta passar
 * um relógio simulado.
 */

import { ordemDoBloco, type BlocoExecucao } from "./execucao";

export type EstadoTimer =
  | { fase: "parado" }
  | { fase: "rodando"; terminaEm: number; totalMs: number }
  | { fase: "pausado"; restanteMs: number; totalMs: number };

export const TIMER_PARADO: EstadoTimer = { fase: "parado" };

/** Passo dos botões −/+ do timer, em segundos. */
export const AJUSTE_SEG = 15;

/** Começa um descanso de `segundos` a partir de `agora` (substitui o que estiver rodando). */
export function iniciar(segundos: number, agora: number): EstadoTimer {
  const totalMs = Math.max(0, Math.round(segundos * 1000));
  if (totalMs === 0) return TIMER_PARADO;
  return { fase: "rodando", terminaEm: agora + totalMs, totalMs };
}

/** Quanto falta, em ms (nunca negativo). Parado = 0. */
export function restante(e: EstadoTimer, agora: number): number {
  if (e.fase === "rodando") return Math.max(0, e.terminaEm - agora);
  if (e.fase === "pausado") return e.restanteMs;
  return 0;
}

/** Se um timer rodando já chegou ao fim. */
export function terminou(e: EstadoTimer, agora: number): boolean {
  return e.fase === "rodando" && agora >= e.terminaEm;
}

/** Pausa guardando o restante. Só tem efeito se estiver rodando. */
export function pausar(e: EstadoTimer, agora: number): EstadoTimer {
  if (e.fase !== "rodando") return e;
  return { fase: "pausado", restanteMs: restante(e, agora), totalMs: e.totalMs };
}

/** Retoma um timer pausado: termina daqui a `restanteMs`. */
export function retomar(e: EstadoTimer, agora: number): EstadoTimer {
  if (e.fase !== "pausado") return e;
  return { fase: "rodando", terminaEm: agora + e.restanteMs, totalMs: e.totalMs };
}

/** Pula o descanso (para o timer). */
export function pular(): EstadoTimer {
  return TIMER_PARADO;
}

/**
 * Soma (ou subtrai, se negativo) `deltaSeg` segundos ao descanso.
 * O restante nunca fica negativo; se chegar a zero rodando, o timer termina.
 */
export function ajustar(e: EstadoTimer, deltaSeg: number, agora: number): EstadoTimer {
  const delta = deltaSeg * 1000;
  if (e.fase === "rodando") {
    const novoRestante = Math.max(0, restante(e, agora) + delta);
    return { ...e, terminaEm: agora + novoRestante, totalMs: Math.max(e.totalMs + delta, novoRestante) };
  }
  if (e.fase === "pausado") {
    const novoRestante = Math.max(0, e.restanteMs + delta);
    return { ...e, restanteMs: novoRestante, totalMs: Math.max(e.totalMs + delta, novoRestante) };
  }
  return e;
}

/** "mm:ss" arredondando para cima (1,2 s restantes mostram 00:02; 0 mostra 00:00). */
export function formatarTempo(ms: number): string {
  const total = Math.ceil(Math.max(0, ms) / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

/**
 * Se marcar esta série deve iniciar o descanso. Num bloco normal, sempre; num
 * composto, só ao fim da rodada (A1 → B1 → descansa): o passo seguinte na ordem
 * do bloco é de outra rodada (outro `numero`) ou não existe (próximo bloco).
 */
export function iniciaDescanso(bloco: BlocoExecucao, treinoBlocoExercicioId: number, numero: number): boolean {
  const passos = ordemDoBloco(bloco);
  const i = passos.findIndex((p) => p.treinoBlocoExercicioId === treinoBlocoExercicioId && p.numero === numero);
  if (i < 0) return false;
  const seguinte = passos[i + 1];
  return !seguinte || seguinte.numero !== numero;
}

/**
 * Duração decorrida para o cronômetro do treino: "mm:ss" abaixo de 1 h e
 * "h:mm:ss" a partir dela (arredonda para baixo: 59,9 s mostram 00:59).
 */
export function formatarDuracao(ms: number): string {
  const total = Math.floor(Math.max(0, ms) / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const mmss = `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  return h > 0 ? `${h}:${mmss}` : mmss;
}
