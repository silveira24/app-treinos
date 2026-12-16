import { useLocalSearchParams } from "expo-router";

import { lerContexto } from "@/features/blocos/fontes";
import { NovoExercicio } from "@/features/blocos/NovoExercicio";

/** Detalhe do exercício escolhido (séries, descanso, reps) antes de salvar. */
export default function NovoExercicioScreen() {
  const p = useLocalSearchParams<{
    contexto?: string;
    donoId: string;
    exercicioId: string;
    blocoId?: string;
  }>();
  return (
    <NovoExercicio
      contexto={lerContexto(p.contexto)}
      donoId={Number(p.donoId)}
      exercicioId={Number(p.exercicioId)}
      blocoId={p.blocoId ? Number(p.blocoId) : undefined}
    />
  );
}
