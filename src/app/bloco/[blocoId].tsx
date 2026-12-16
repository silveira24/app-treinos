import { useLocalSearchParams } from "expo-router";

import { EditorBloco } from "@/features/blocos/EditorBloco";
import { lerContexto } from "@/features/blocos/fontes";

/** Edição de um bloco da ficha ou do treino em andamento (param `contexto`). */
export default function EditarBlocoScreen() {
  const p = useLocalSearchParams<{ blocoId: string; contexto?: string }>();
  return <EditorBloco contexto={lerContexto(p.contexto)} blocoId={Number(p.blocoId)} />;
}
