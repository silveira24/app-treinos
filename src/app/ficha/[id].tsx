import { useLocalSearchParams } from "expo-router";

import { EditorFicha } from "@/features/fichas/EditorFicha";

export default function EditarFichaScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <EditorFicha fichaId={Number(id)} />;
}
