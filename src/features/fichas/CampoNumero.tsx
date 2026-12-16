import { StyleSheet, TextInput, View } from "react-native";

import { ThemedText } from "@/components/ThemedText";
import { useAppTheme } from "@/theme";

type Props = {
  rotulo: string;
  /** Rótulo para leitores de tela e testes (padrão: `rotulo`). */
  accessibilityLabel?: string;
  valor: string;
  onChange: (texto: string) => void;
  /** Chamado ao sair do campo: é quando o valor é validado e salvo. */
  onConfirmar: () => void;
};

/** Campo numérico pequeno (teclado numérico) com rótulo acima. */
export function CampoNumero({ rotulo, accessibilityLabel, valor, onChange, onConfirmar }: Props) {
  const { colors, spacing, radius } = useAppTheme();
  return (
    <View style={{ gap: spacing.xs }}>
      <ThemedText variant="caption" muted>
        {rotulo}
      </ThemedText>
      <TextInput
        accessibilityLabel={accessibilityLabel ?? rotulo}
        value={valor}
        onChangeText={onChange}
        onBlur={onConfirmar}
        onSubmitEditing={onConfirmar}
        keyboardType="number-pad"
        returnKeyType="done"
        selectTextOnFocus
        maxLength={4}
        style={[
          styles.input,
          {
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
  input: { minWidth: 64, height: 48, borderWidth: 1, fontSize: 18, fontWeight: "600", textAlign: "center" },
});
