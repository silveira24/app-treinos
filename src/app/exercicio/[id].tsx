import { useLocalSearchParams } from "expo-router";

import { Screen } from "@/components/Screen";
import { ThemedText } from "@/components/ThemedText";
import { FormularioExercicio } from "@/features/exercicios/FormularioExercicio";

/** Criar (`/exercicio/novo`) ou editar (`/exercicio/123`) um exercício. Aberta como modal. */
export default function ExercicioScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  if (id === "novo") return <FormularioExercicio id={null} />;
  const numero = Number(id);
  if (!Number.isInteger(numero)) {
    return (
      <Screen>
        <ThemedText muted>Exercício não encontrado.</ThemedText>
      </Screen>
    );
  }
  return <FormularioExercicio key={numero} id={numero} />;
}
