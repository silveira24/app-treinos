import { ScrollView, StyleSheet, View } from "react-native";

import { Botao } from "@/components/Botao";
import { ThemedText } from "@/components/ThemedText";
import { mensagemAmigavel } from "@/lib/erros";
import { useAppTheme } from "@/theme";

type Props = {
  titulo?: string;
  /** Erro original: vira uma mensagem amigável; o detalhe técnico aparece pequeno. */
  erro?: unknown;
  mensagem?: string;
  onTentarDeNovo?: () => void;
  /** Ocupa a tela toda, centralizado (erro do app/banco), em vez de um bloco na tela. */
  telaCheia?: boolean;
};

/** Mensagem de erro com o botão "Tentar de novo". */
export function TelaErro({ titulo = "Algo deu errado", erro, mensagem, onTentarDeNovo, telaCheia }: Props) {
  const { colors, spacing } = useAppTheme();
  const detalhe = erro instanceof Error ? erro.message : erro !== undefined ? String(erro) : null;
  const conteudo = (
    <View testID="tela-erro" style={{ gap: spacing.md, padding: spacing.md }}>
      <ThemedText variant="title">{titulo}</ThemedText>
      <ThemedText>{mensagem ?? mensagemAmigavel(erro)}</ThemedText>
      {onTentarDeNovo ? (
        <Botao testID="tentar-de-novo" label="Tentar de novo" variante="primario" onPress={onTentarDeNovo} />
      ) : null}
      {detalhe ? (
        <ThemedText variant="caption" muted selectable>
          Detalhe: {detalhe}
        </ThemedText>
      ) : null}
    </View>
  );
  if (!telaCheia) return conteudo;
  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={styles.centro}
    >
      {conteudo}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  centro: { flexGrow: 1, justifyContent: "center" },
});
