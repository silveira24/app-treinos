import { LinkButton } from "@/components/LinkButton";
import { Screen } from "@/components/Screen";
import { ThemedText } from "@/components/ThemedText";

export default function HistoricoScreen() {
  return (
    <Screen>
      <ThemedText variant="title">Histórico</ThemedText>
      <ThemedText muted>Os treinos finalizados aparecerão aqui.</ThemedText>
      <LinkButton href="/historico/1" label="Ver treino (exemplo)" />
    </Screen>
  );
}
