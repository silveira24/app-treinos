import { useLocalSearchParams } from "expo-router";

import { DetalheFicha } from "@/features/fichas/DetalheFicha";

export default function FichaScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <DetalheFicha fichaId={Number(id)} />;
}
