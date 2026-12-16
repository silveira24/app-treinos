/**
 * Formatação do histórico (lógica pura, sem React nem banco).
 *
 * Datas são formatadas à mão a partir do horário local do aparelho
 * (`getDate`, `getHours`...), sem `Intl`: o resultado é o mesmo no celular
 * (Hermes) e no Jest, e não depende dos dados de localidade instalados.
 */

const DIAS_SEMANA = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];

const dois = (n: number) => String(n).padStart(2, "0");

/** Data no padrão brasileiro com dia da semana: "qua, 16/12/2026". */
export function formatarData(epochMs: number): string {
  const d = new Date(epochMs);
  return `${DIAS_SEMANA[d.getDay()]}, ${dois(d.getDate())}/${dois(d.getMonth() + 1)}/${d.getFullYear()}`;
}

/** Hora local "09:05". */
export function formatarHora(epochMs: number): string {
  const d = new Date(epochMs);
  return `${dois(d.getHours())}:${dois(d.getMinutes())}`;
}

/** Data e hora: "qua, 16/12/2026 · 09:05". */
export function formatarDataHora(epochMs: number): string {
  return `${formatarData(epochMs)} · ${formatarHora(epochMs)}`;
}

/**
 * Duração em minutos (arredondada para baixo): 65 min → "1h 05min", 45 min → "45min",
 * 2 h → "2h 00min". Sem duração (nula ou negativa) → "—".
 */
export function formatarDuracao(ms: number | null | undefined): string {
  if (ms == null || !Number.isFinite(ms) || ms < 0) return "—";
  const totalMin = Math.floor(ms / 60_000);
  const h = Math.floor(totalMin / 60);
  const min = totalMin % 60;
  return h > 0 ? `${h}h ${dois(min)}min` : `${min}min`;
}

/**
 * Volume em kg no padrão brasileiro, com separador de milhar e no máximo
 * uma casa decimal: 1234.5 → "1.234,5 kg", 800 → "800 kg".
 */
export function formatarVolume(kg: number): string {
  const arred = Math.round(kg * 10) / 10;
  const [inteiro, decimal] = Math.abs(arred).toFixed(1).split(".");
  const comMilhar = inteiro.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  const sinal = arred < 0 ? "-" : "";
  return `${sinal}${comMilhar}${decimal === "0" ? "" : `,${decimal}`} kg`;
}

/** "1 série", "12 séries". */
export function formatarQtdSeries(n: number): string {
  return n === 1 ? "1 série" : `${n} séries`;
}
