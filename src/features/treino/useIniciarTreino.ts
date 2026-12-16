import { router } from "expo-router";
import { Alert } from "react-native";

import { useRepos } from "@/db";
import { tentar } from "@/lib/erros";

/**
 * Iniciar treino (de uma ficha ou vazio). Só um treino em andamento por vez:
 * se já houver um, oferece continuar em vez de iniciar outro.
 */
export function useIniciarTreino() {
  const { treinos } = useRepos();

  /** Retorna `true` se pode iniciar (não há treino em andamento). */
  async function podeIniciar(): Promise<boolean> {
    const r = await tentar(() => treinos.buscarEmAndamento());
    if (!r.ok) return false;
    const atual = r.valor;
    if (!atual) return true;
    Alert.alert(
      "Treino em andamento",
      `"${atual.nome}" ainda está em andamento. Continue ou finalize antes de iniciar outro.`,
      [
        { text: "Cancelar", style: "cancel" },
        { text: "Continuar treino", onPress: () => router.push("/treino") },
      ],
    );
    return false;
  }

  async function iniciarDeFicha(fichaId: number): Promise<void> {
    if (!(await podeIniciar())) return;
    const r = await tentar(() => treinos.iniciarDeFicha(fichaId));
    if (r.ok) router.push("/treino");
  }

  async function iniciarVazio(nome: string): Promise<void> {
    const r = await tentar(() => treinos.iniciarVazio(nome));
    if (r.ok) router.push("/treino");
  }

  return { podeIniciar, iniciarDeFicha, iniciarVazio };
}
