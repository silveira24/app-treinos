import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { Vibration } from "react-native";

import * as T from "./timer";

/** Padrão de vibração ao terminar o descanso (Android: espera, vibra, pausa, vibra...). */
const VIBRACAO = [0, 400, 200, 400, 200, 400];

export type TimerApi = {
  estado: T.EstadoTimer;
  iniciar: (segundos: number) => void;
  pausar: () => void;
  retomar: () => void;
  pular: () => void;
  ajustar: (deltaSeg: number) => void;
};

const TimerContext = createContext<TimerApi | null>(null);

/**
 * Guarda o timer de descanso acima das telas (no layout raiz): trocar de tela,
 * abrir o seletor ou ir para outra aba não perde o timer. Quando o descanso
 * termina, vibra (com o app aberto) e o timer volta a "parado".
 */
export function TimerProvider({ children }: { children: ReactNode }) {
  const [estado, setEstado] = useState<T.EstadoTimer>(T.TIMER_PARADO);

  // Agenda o fim do descanso pelo horário de término (não por ticks).
  useEffect(() => {
    if (estado.fase !== "rodando") return;
    const id = setTimeout(
      () => {
        Vibration.vibrate(VIBRACAO);
        setEstado((atual) => (atual === estado ? T.TIMER_PARADO : atual));
      },
      Math.max(0, estado.terminaEm - Date.now()),
    );
    return () => clearTimeout(id);
  }, [estado]);

  const api = useMemo<TimerApi>(
    () => ({
      estado,
      iniciar: (segundos) => setEstado(T.iniciar(segundos, Date.now())),
      pausar: () => setEstado((e) => T.pausar(e, Date.now())),
      retomar: () => setEstado((e) => T.retomar(e, Date.now())),
      pular: () => setEstado(T.pular()),
      ajustar: (deltaSeg) => setEstado((e) => T.ajustar(e, deltaSeg, Date.now())),
    }),
    [estado],
  );

  return <TimerContext.Provider value={api}>{children}</TimerContext.Provider>;
}

export function useTimer(): TimerApi {
  const api = useContext(TimerContext);
  if (!api) throw new Error("useTimer precisa estar dentro de <TimerProvider>");
  return api;
}

/**
 * Re-renderiza a cada `intervaloMs` enquanto `ativo`, devolvendo o horário atual.
 * Só serve para atualizar a tela: o tempo certo vem sempre de `terminaEm`.
 */
export function useAgora(ativo: boolean, intervaloMs = 250): number {
  const [agora, setAgora] = useState(() => Date.now());
  useEffect(() => {
    if (!ativo) return;
    const tick = () => setAgora(Date.now());
    const primeiro = setTimeout(tick, 0); // atualiza logo ao ativar (fora do render)
    const id = setInterval(tick, intervaloMs);
    return () => {
      clearTimeout(primeiro);
      clearInterval(id);
    };
  }, [ativo, intervaloMs]);
  return agora;
}
