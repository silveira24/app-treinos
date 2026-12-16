/** Carga (kg, passo de 0,5) e repetições: ajuste com −/+ e leitura do texto digitado. */

export const PASSO_CARGA = 0.5;
export const CARGA_MAXIMA = 999.5;
export const REPS_MAXIMAS = 999;

/** Arredonda para o múltiplo de 0,5 mais próximo, sem passar dos limites. */
export function arredondarCarga(kg: number): number {
  const r = Math.round(kg / PASSO_CARGA) * PASSO_CARGA;
  return Math.min(CARGA_MAXIMA, Math.max(0, r));
}

/** Soma `passos` × 0,5 kg (negativo para diminuir). Nunca fica abaixo de 0. */
export function ajustarCarga(kg: number, passos: number): number {
  return arredondarCarga(kg + passos * PASSO_CARGA);
}

/**
 * Lê a carga digitada. Aceita vírgula ou ponto como separador decimal
 * ("12,5", "12.5", " 20 ") e arredonda para o passo de 0,5.
 * Retorna `null` se o texto não for um número válido (vazio, negativo, letras).
 */
export function lerCarga(texto: string): number | null {
  const t = texto.trim().replace(",", ".");
  if (!/^\d+(\.\d*)?$|^\.\d+$/.test(t)) return null;
  const n = Number(t);
  if (!Number.isFinite(n) || n > CARGA_MAXIMA) return null;
  return arredondarCarga(n);
}

/** Formata a carga no padrão brasileiro: 20 → "20", 12.5 → "12,5". */
export function formatarCarga(kg: number): string {
  return String(arredondarCarga(kg)).replace(".", ",");
}

/** Soma `delta` às reps, entre 0 e o máximo. */
export function ajustarReps(reps: number, delta: number): number {
  return Math.min(REPS_MAXIMAS, Math.max(0, Math.round(reps + delta)));
}
