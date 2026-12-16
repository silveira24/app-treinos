/** Validação dos campos numéricos da edição de blocos (texto digitado → número). */
import { lerDescanso } from "@/features/blocos/formato";

export type Resultado<T> = { ok: true; valor: T } | { ok: false; erro: string };

export const PADRAO_BLOCO = { series: 3, descansoSeg: 90, repsMin: 8, repsMax: 12 } as const;

/** Inteiro não negativo a partir do texto (aceita espaços nas pontas); `null` se inválido. */
export function lerInteiro(texto: string): number | null {
  const t = texto.trim();
  if (!/^\d+$/.test(t)) return null;
  return Number(t);
}

export function validarSeries(texto: string): Resultado<number> {
  const n = lerInteiro(texto);
  if (n === null || n < 1) return { ok: false, erro: "Séries: informe um número a partir de 1." };
  if (n > 99) return { ok: false, erro: "Séries: no máximo 99." };
  return { ok: true, valor: n };
}

/** Descanso em segundos ("90") ou minutos:segundos ("1:30"). */
export function validarDescanso(texto: string): Resultado<number> {
  const n = lerDescanso(texto);
  if (n === null) return { ok: false, erro: "Descanso: use segundos (90) ou minutos:segundos (1:30)." };
  if (n > 3600) return { ok: false, erro: "Descanso: no máximo 60:00." };
  return { ok: true, valor: n };
}

export function validarReps(
  minTexto: string,
  maxTexto: string,
): Resultado<{ repsMin: number; repsMax: number }> {
  const min = lerInteiro(minTexto);
  const max = lerInteiro(maxTexto);
  if (min === null || min < 1) return { ok: false, erro: "Reps mín.: a partir de 1." };
  if (max === null || max < min) return { ok: false, erro: "Reps máx.: deve ser ≥ reps mín." };
  if (max > 999) return { ok: false, erro: "Reps máx.: no máximo 999." };
  return { ok: true, valor: { repsMin: min, repsMax: max } };
}

/** Séries e descanso do bloco de uma vez (primeiro erro encontrado). */
export function validarParametros(
  seriesTexto: string,
  descansoTexto: string,
): Resultado<{ series: number; descansoSeg: number }> {
  const s = validarSeries(seriesTexto);
  if (!s.ok) return s;
  const d = validarDescanso(descansoTexto);
  if (!d.ok) return d;
  return { ok: true, valor: { series: s.valor, descansoSeg: d.valor } };
}
