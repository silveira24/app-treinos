import { useLocalSearchParams } from "expo-router";

import { Screen } from "@/components/Screen";
import { DetalheTreino } from "@/features/historico/DetalheTreino";

export default function DetalheHistoricoScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <Screen>
      <DetalheTreino id={Number(id)} />
    </Screen>
  );
}
