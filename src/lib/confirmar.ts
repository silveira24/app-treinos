import { Alert } from "react-native";

import { tentar } from "./erros";

/**
 * Pede confirmação antes de uma ação destrutiva (apagar, remover, descartar):
 * botões "Cancelar" e `rotulo` (estilo destrutivo). Erros em `onConfirmar` viram alerta.
 */
export function confirmarDestrutivo(
  titulo: string,
  mensagem: string,
  onConfirmar: () => unknown,
  rotulo = "Apagar",
): void {
  Alert.alert(titulo, mensagem, [
    { text: "Cancelar", style: "cancel" },
    { text: rotulo, style: "destructive", onPress: () => tentar(onConfirmar) },
  ]);
}
