/**
 * Lógica pura dos blocos (ficha e treino): textos dos cartões, descanso em
 * minutos:segundos e os passos dos botões −/+ da tela de edição.
 */
import { tipoBloco } from "@/features/fichas/ordem";
import { formatarFaixa } from "@/features/treino/referencia";

export const DESCANSO_MAX = 3600;
export const SERIES_MAX = 99;
/** Passo dos botões −/+ do descanso. */
export const PASSO_DESCANSO = 15;

/** Segundos → "m:ss" (90 → "1:30", 45 → "0:45"). */
export function formatarDescanso(seg: number): string {
  const s = Math.max(0, Math.round(seg));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** Descanso para os resumos: "descanso 1:30" ou "sem descanso". */
export function textoDescanso(seg: number): string {
  return seg > 0 ? `descanso ${formatarDescanso(seg)}` : "sem descanso";
}

/** "1 série" / "3 séries". */
export function textoSeries(n: number): string {
  return `${n} ${n === 1 ? "série" : "séries"}`;
}

/**
 * Lê o descanso digitado: segundos ("90") ou minutos:segundos ("1:30").
 * `null` se não der para entender.
 */
export function lerDescanso(texto: string): number | null {
  const t = texto.trim();
  if (/^\d+$/.test(t)) return Number(t);
  const m = /^(\d+):(\d{2})$/.exec(t);
  if (!m) return null;
  const seg = Number(m[2]);
  if (seg >= 60) return null;
  return Number(m[1]) * 60 + seg;
}

/** Botões −/+ do descanso: soma `delta` segundos (limites 0 e 3600) e devolve "m:ss". */
export function passoDescanso(texto: string, delta: number): string {
  const atual = lerDescanso(texto) ?? 0;
  return formatarDescanso(Math.min(DESCANSO_MAX, Math.max(0, atual + delta)));
}

/** Botões −/+ das séries: soma `delta` (limites 1 e 99). */
export function passoSeries(texto: string, delta: number): string {
  const n = Number(texto.trim());
  const atual = Number.isInteger(n) && /^\d+$/.test(texto.trim()) ? n : 1;
  return String(Math.min(SERIES_MAX, Math.max(1, atual + delta)));
}

type BlocoResumivel = {
  series: number;
  descansoSeg: number;
  exercicios: readonly { repsMin: number; repsMax: number }[];
};

/**
 * Linha de resumo do cartão do bloco. Exercício normal: "3 × 8–12 · descanso 1:30";
 * composto (a faixa aparece em cada exercício): "3 séries · descanso 1:30".
 */
export function resumoBloco(b: BlocoResumivel): string {
  if (b.exercicios.length === 1) {
    const e = b.exercicios[0];
    return `${b.series} × ${formatarFaixa(e.repsMin, e.repsMax)} · ${textoDescanso(b.descansoSeg)}`;
  }
  return `${textoSeries(b.series)} · ${textoDescanso(b.descansoSeg)}`;
}

function plural(n: number, singular: string, pluralTexto: string): string {
  return `${n} ${n === 1 ? singular : pluralTexto}`;
}

/**
 * Resumo do cartão da ficha a partir do nº de exercícios de cada bloco:
 * "5 exercícios · 1 bi-set" ou "Nenhum exercício".
 */
export function resumoFicha(tamanhosBlocos: readonly number[]): string {
  const total = tamanhosBlocos.reduce((s, n) => s + n, 0);
  if (total === 0) return "Nenhum exercício";
  const partes = [plural(total, "exercício", "exercícios")];
  const contagem = new Map<string, number>();
  for (const n of tamanhosBlocos) {
    const tipo = tipoBloco(n);
    if (tipo) contagem.set(tipo, (contagem.get(tipo) ?? 0) + 1);
  }
  for (const tipo of ["Bi-set", "Tri-set", "Composto"]) {
    const n = contagem.get(tipo);
    if (!n) continue;
    const nome = tipo.toLowerCase();
    partes.push(plural(n, nome, `${nome}s`));
  }
  return partes.join(" · ");
}

/**
 * Quantas séries já registradas seriam apagadas se o bloco passasse a ter
 * `novasSeries` (as de número maior deixam de existir).
 */
export function registrosPerdidos(
  exercicios: readonly { seriesFeitas: readonly number[] }[],
  novasSeries: number,
): number {
  return exercicios.reduce((s, e) => s + e.seriesFeitas.filter((n) => n > novasSeries).length, 0);
}
