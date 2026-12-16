import { Screen } from "@/components/Screen";
import { ThemedText } from "@/components/ThemedText";

export default function TreinoEmAndamentoScreen() {
  return (
    <Screen>
      <ThemedText variant="title">Treino em andamento</ThemedText>
      <ThemedText muted>Nenhum treino em andamento.</ThemedText>
    </Screen>
  );
}
