import { Alert } from "react-native";

/** Título padrão do aviso de erro. */
export const TITULO_ERRO = "Não deu certo";

const MENSAGEM_GENERICA = "Não foi possível concluir a ação. Tente de novo.";

// Mensagens que vêm do SQLite/JS (em inglês, técnicas): não servem para o usuário.
const TECNICA =
  /SQLITE|constraint|no such|syntax error|database|disk|locked|undefined|null is not|is not a function|cannot read|TypeError|ReferenceError|NativeDatabase|Call to function/i;

/**
 * Traduz um erro qualquer para uma mensagem em português para mostrar ao usuário.
 * Mensagens nossas (repositórios, validação) passam; erros técnicos viram um texto genérico.
 */
export function mensagemAmigavel(erro: unknown): string {
  const msg = erro instanceof Error ? erro.message : typeof erro === "string" ? erro : "";
  if (!msg.trim() || TECNICA.test(msg)) return MENSAGEM_GENERICA;
  return msg;
}

/** Registra o erro no console (para depuração) e mostra um alerta amigável. */
export function avisarErro(erro: unknown, titulo: string = TITULO_ERRO): void {
  console.error(`[app-treinos] ${titulo}:`, erro);
  Alert.alert(titulo, mensagemAmigavel(erro));
}

/**
 * Roda `fn` e, se ela falhar, avisa o usuário (sem deixar promise rejeitada solta).
 * Retorna `{ ok: true, valor }` ou `{ ok: false }`.
 */
export async function tentar<T>(
  fn: () => T | Promise<T>,
  titulo?: string,
): Promise<{ ok: true; valor: T } | { ok: false }> {
  try {
    return { ok: true, valor: await fn() };
  } catch (e) {
    avisarErro(e, titulo);
    return { ok: false };
  }
}

/**
 * Embrulha um handler de UI (onPress, onConfirmar...) para que erros virem
 * alerta em vez de promise rejeitada sem tratamento.
 */
export function comErro<A extends unknown[]>(
  fn: (...args: A) => unknown,
  titulo?: string,
): (...args: A) => Promise<boolean> {
  return async (...args: A) => (await tentar(() => fn(...args), titulo)).ok;
}
