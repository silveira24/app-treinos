import { StyleSheet, TextInput, View } from "react-native";

import { ThemedText } from "@/components/ThemedText";
import { useAppTheme } from "@/theme";

type Props = {
  /** Rótulo acima do campo (vazio = sem rótulo visível). */
  rotulo: string;
  /** Rótulo para leitores de tela e testes (padrão: `rotulo`). */
  accessibilityLabel?: string;
  testID?: string;
  valor: string;
  onChange: (texto: string) => void;
  /** Chamado ao sair do campo (ex.: para normalizar o texto). */
  onConfirmar?: () => void;
  /** Largura mínima do campo (padrão 64). */
  largura?: number;
};

/** Campo numérico (teclado numérico) com rótulo acima. */
export function CampoNumero({
  rotulo,
  accessibilityLabel,
  testID,
  valor,
  onChange,
  onConfirmar,
  largura = 64,
}: Props) {
  const { colors, spacing, radius } = useAppTheme();
  return (
    <View style={{ gap: spacing.xs }}>
      {rotulo ? (
        <ThemedText variant="caption" muted>
          {rotulo}
        </ThemedText>
      ) : null}
      <TextInput
        testID={testID}
        accessibilityLabel={accessibilityLabel ?? rotulo}
        value={valor}
        onChangeText={onChange}
        onBlur={onConfirmar}
        onSubmitEditing={onConfirmar}
        keyboardType="number-pad"
        returnKeyType="done"
        selectTextOnFocus
        maxLength={5}
        style={[
          styles.input,
          {
            minWidth: largura,
            color: colors.text,
            borderColor: colors.border,
            backgroundColor: colors.background,
            borderRadius: radius.sm,
            paddingHorizontal: spacing.sm,
          },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  input: { height: 48, borderWidth: 1, fontSize: 18, fontWeight: "600", textAlign: "center" },
});
