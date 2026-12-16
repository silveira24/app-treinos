import { Screen } from "@/components/Screen";
import { ListaFichas } from "@/features/fichas/ListaFichas";
import { useRetomarAoAbrir } from "@/features/treino/RetomadaProvider";

export default function TreinarScreen() {
  // Ao abrir o app com um treino em andamento, vai direto para ele (uma vez).
  useRetomarAoAbrir();
  return (
    <Screen>
      <ListaFichas />
    </Screen>
  );
}
