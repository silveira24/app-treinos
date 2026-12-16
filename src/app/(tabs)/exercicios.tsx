import { Screen } from "@/components/Screen";
import { ThemedText } from "@/components/ThemedText";

export default function ExerciciosScreen() {
  return (
    <Screen>
      <ThemedText variant="title">Exercícios</ThemedText>
      <ThemedText muted>O catálogo de exercícios aparecerá aqui.</ThemedText>
    </Screen>
  );
}
