import { useEffect, useState } from "react";

import { ThemedText } from "@/components/ThemedText";
import { useRepos } from "@/db";

export function textoContagem(total: number): string {
  return total === 1 ? "1 exercício cadastrado" : `${total} exercícios cadastrados`;
}

/** Mostra quantos exercícios existem no catálogo. */
export function ContagemExercicios() {
  const { exercicios } = useRepos();
  const [total, setTotal] = useState<number | null>(null);

  useEffect(() => {
    let ativo = true;
    exercicios
      .contar()
      .then((n) => {
        if (ativo) setTotal(n);
      })
      .catch((e) => console.error("[app-treinos] Erro ao contar exercícios:", e));
    return () => {
      ativo = false;
    };
  }, [exercicios]);

  if (total === null) return <ThemedText muted>Carregando…</ThemedText>;
  return <ThemedText>{textoContagem(total)}</ThemedText>;
}
