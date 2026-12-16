import { useState } from "react";
import { KeyboardAvoidingView, Modal, Platform, StyleSheet, TextInput, View } from "react-native";

import { ThemedText } from "@/components/ThemedText";
import { useAppTheme } from "@/theme";

import { Botao } from "./Botao";

type Props = {
  titulo: string;
  valorInicial?: string;
  onCancelar: () => void;
  onSalvar: (nome: string) => void;
};

/**
 * Janela que pede o nome da ficha (criar ou renomear).
 * Renderize só quando for mostrar: o estado do campo começa em `valorInicial`.
 */
export function NomeFichaModal({ titulo, valorInicial = "", onCancelar, onSalvar }: Props) {
  const { colors, spacing, radius } = useAppTheme();
  const [nome, setNome] = useState(valorInicial);
  const valido = nome.trim().length > 0;

  function salvar() {
    if (valido) onSalvar(nome.trim());
  }

  return (
    <Modal transparent animationType="fade" onRequestClose={onCancelar}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={[styles.fundo, { padding: spacing.lg }]}
      >
        <View
          style={{
            backgroundColor: colors.surface,
            borderRadius: radius.md,
            padding: spacing.md,
            gap: spacing.md,
          }}
        >
          <ThemedText variant="subtitle">{titulo}</ThemedText>
          <TextInput
            accessibilityLabel="Nome da ficha"
            placeholder="Ex.: Treino A — Peito e tríceps"
            placeholderTextColor={colors.textMuted}
            value={nome}
            onChangeText={setNome}
            onSubmitEditing={salvar}
            autoFocus
            maxLength={60}
            returnKeyType="done"
            style={{
              color: colors.text,
              borderColor: colors.border,
              borderWidth: 1,
              borderRadius: radius.sm,
              padding: spacing.sm,
              fontSize: 16,
            }}
          />
          <View style={[styles.botoes, { gap: spacing.sm }]}>
            <Botao label="Cancelar" onPress={onCancelar} />
            <Botao label="Salvar" variante="primario" disabled={!valido} onPress={salvar} />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fundo: { flex: 1, justifyContent: "center", backgroundColor: "rgba(0,0,0,0.5)" },
  botoes: { flexDirection: "row", justifyContent: "flex-end" },
});
