import { LinkButton } from "@/components/LinkButton";
import { Screen } from "@/components/Screen";
import { ThemedText } from "@/components/ThemedText";

export default function TreinarScreen() {
  return (
    <Screen>
      <ThemedText variant="title">Treinar</ThemedText>
      <ThemedText muted>Suas fichas de treino aparecerão aqui.</ThemedText>
      <LinkButton href="/ficha/nova" label="Editar ficha (exemplo)" />
      <LinkButton href="/treino" label="Treino em andamento" />
    </Screen>
  );
}
