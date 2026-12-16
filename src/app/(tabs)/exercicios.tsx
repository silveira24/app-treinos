import { Screen } from "@/components/Screen";
import { ThemedText } from "@/components/ThemedText";
import { ContagemExercicios } from "@/features/exercicios/ContagemExercicios";

export default function ExerciciosScreen() {
  return (
    <Screen>
      <ThemedText variant="title">Exercícios</ThemedText>
      <ContagemExercicios />
    </Screen>
  );
}
