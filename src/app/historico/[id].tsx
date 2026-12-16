import { useLocalSearchParams } from "expo-router";

import { Screen } from "@/components/Screen";
import { ThemedText } from "@/components/ThemedText";

export default function DetalheHistoricoScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <Screen>
      <ThemedText variant="title">Detalhe do treino</ThemedText>
      <ThemedText muted>Treino: {id}</ThemedText>
    </Screen>
  );
}
