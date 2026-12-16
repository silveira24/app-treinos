import { useState } from "react";
import { KeyboardAvoidingView, Modal, Platform, StyleSheet, TextInput, View } from "react-native";

import { Botao } from "@/components/Botao";
import { ThemedText } from "@/components/ThemedText";
import { useAppTheme } from "@/theme";

type Props = {
  titulo: string;
  valorInicial?: string;
  /** Rótulo do campo para leitores de tela e testes (padrão: "Nome da ficha"). */
  rotuloCampo?: string;
  placeholder?: string;
  /** Texto do botão de confirmar (padrão: "Salvar"). */
  rotuloSalvar?: string;
  onCancelar: () => void;
  onSalvar: (nome: string) => void;
};

/**
 * Janela que pede um nome (criar/renomear ficha, iniciar treino vazio).
 * Renderize só quando for mostrar: o estado do campo começa em `valorInicial`.
 */
export function NomeFichaModal({
  titulo,
  valorInicial = "",
  rotuloCampo = "Nome da ficha",
  placeholder = "Ex.: Treino A — Peito e tríceps",
  rotuloSalvar = "Salvar",
  onCancelar,
  onSalvar,
}: Props) {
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
            testID="campo-nome"
            accessibilityLabel={rotuloCampo}
            placeholder={placeholder}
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
              paddingHorizontal: spacing.sm,
              minHeight: 48,
              fontSize: 16,
            }}
          />
          <View style={[styles.botoes, { gap: spacing.sm }]}>
            <Botao label="Cancelar" onPress={onCancelar} />
            <Botao
              testID="botao-salvar-nome"
              label={rotuloSalvar}
              variante="primario"
              disabled={!valido}
              onPress={salvar}
            />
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
