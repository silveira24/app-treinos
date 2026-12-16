import { router } from "expo-router";
import { createContext, useContext, useEffect, useRef, type ReactNode, type RefObject } from "react";

import { useRepos } from "@/db";

const RetomadaContext = createContext<RefObject<boolean> | null>(null);

/**
 * Guarda se o app já verificou, nesta abertura, se havia treino em andamento.
 * Fica no layout raiz: vive enquanto o app estiver aberto e recomeça ao reabrir.
 */
export function RetomadaProvider({ children }: { children: ReactNode }) {
  const verificadoRef = useRef(false);
  return <RetomadaContext.Provider value={verificadoRef}>{children}</RetomadaContext.Provider>;
}

/**
 * Na primeira vez que a tela monta após abrir o app, se houver treino em
 * andamento (fim nulo), abre a tela do treino. Só acontece uma vez por abertura.
 */
export function useRetomarAoAbrir() {
  const verificadoRef = useContext(RetomadaContext);
  const { treinos } = useRepos();

  useEffect(() => {
    if (!verificadoRef || verificadoRef.current) return;
    // Sem cancelamento no cleanup: no modo estrito o efeito roda duas vezes e a
    // segunda já encontra a ref = true; a primeira precisa concluir.
    verificadoRef.current = true;
    treinos
      .buscarEmAndamento()
      .then((t) => {
        if (t) router.push("/treino");
      })
      // Falhar aqui só significa não retomar sozinho: a aba Treinar mostra o erro ao carregar.
      .catch((e) => console.error("[app-treinos] Erro ao verificar treino em andamento:", e));
  }, [verificadoRef, treinos]);
}
