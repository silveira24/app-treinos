import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";

export type Carga<T> =
  | { estado: "carregando" }
  | { estado: "erro"; erro: unknown }
  | { estado: "pronto"; dados: T };

/**
 * Carrega dados para uma tela, com estados de carregando/erro/pronto.
 * Carrega ao montar e de novo sempre que a tela ganha foco (ex.: ao voltar de outra tela).
 * `recarregar()` mantém os dados atuais na tela enquanto busca (sem piscar) e nunca rejeita.
 * `carregar` deve ser estável (useCallback).
 */
export function useCarga<T>(carregar: () => Promise<T>): {
  carga: Carga<T>;
  recarregar: () => Promise<void>;
  tentarDeNovo: () => void;
} {
  const [carga, setCarga] = useState<Carga<T>>({ estado: "carregando" });
  // Só a resposta da busca mais recente vale (evita resposta antiga sobrescrever a nova).
  const ultima = useRef(0);
  const montado = useRef(true);

  const recarregar = useCallback(async () => {
    const id = ++ultima.current;
    try {
      const dados = await carregar();
      if (montado.current && id === ultima.current) setCarga({ estado: "pronto", dados });
    } catch (erro) {
      console.error("[app-treinos] Erro ao carregar:", erro);
      if (montado.current && id === ultima.current) setCarga({ estado: "erro", erro });
    }
  }, [carregar]);

  useEffect(() => {
    montado.current = true;
    return () => {
      montado.current = false;
    };
  }, []);

  useFocusEffect(
    useCallback(() => {
      recarregar();
    }, [recarregar]),
  );

  /** Para o botão "Tentar de novo": volta a mostrar "carregando" e busca de novo. */
  const tentarDeNovo = useCallback(() => {
    setCarga({ estado: "carregando" });
    recarregar();
  }, [recarregar]);

  return { carga, recarregar, tentarDeNovo };
}
