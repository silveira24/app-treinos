import { useLocalSearchParams } from "expo-router";

import { lerContexto } from "@/features/blocos/fontes";
import { SeletorExercicio } from "@/features/blocos/SeletorExercicio";

/** Seletor de exercício (seleção única). Params: contexto, donoId e blocoId (composto). */
export default function EscolherExercicioScreen() {
  const p = useLocalSearchParams<{ contexto?: string; donoId: string; blocoId?: string }>();
  return (
    <SeletorExercicio
      contexto={lerContexto(p.contexto)}
      donoId={Number(p.donoId)}
      blocoId={p.blocoId ? Number(p.blocoId) : undefined}
    />
  );
}
