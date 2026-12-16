import { useLocalSearchParams } from "expo-router";

import { Screen } from "@/components/Screen";
import { ThemedText } from "@/components/ThemedText";

export default function EditarFichaScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <Screen>
      <ThemedText variant="title">Editar ficha</ThemedText>
      <ThemedText muted>Ficha: {id}</ThemedText>
    </Screen>
  );
}
