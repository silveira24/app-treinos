import { router } from "expo-router";

import type { Contexto } from "./fontes";

/**
 * Abre o seletor de exercícios. Sem `blocoId`, o exercício escolhido vira um
 * bloco novo; com `blocoId`, entra nesse bloco (composto).
 */
export function abrirSeletor(p: { contexto: Contexto; donoId: number; blocoId?: number }) {
  router.push({
    pathname: "/bloco/escolher",
    params: {
      contexto: p.contexto,
      donoId: String(p.donoId),
      ...(p.blocoId !== undefined ? { blocoId: String(p.blocoId) } : {}),
    },
  });
}

/** Abre a tela de edição do bloco (séries, descanso, reps, compostos). */
export function abrirEdicaoBloco(contexto: Contexto, blocoId: number) {
  router.push({ pathname: "/bloco/[blocoId]", params: { blocoId: String(blocoId), contexto } });
}
