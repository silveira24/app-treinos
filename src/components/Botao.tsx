import { Pressable, StyleSheet, type PressableProps } from "react-native";

import { ThemedText } from "@/components/ThemedText";
import { useAppTheme } from "@/theme";

type Variante = "primario" | "secundario" | "perigo";

type Props = Omit<PressableProps, "children" | "style"> & {
  label: string;
  variante?: Variante;
  /** Botão compacto (ex.: ↑ ↓ dentro de um bloco). */
  pequeno?: boolean;
};

/** Botão simples do app (primário, secundário ou perigo). */
export function Botao({ label, variante = "secundario", pequeno = false, disabled, ...rest }: Props) {
  const { colors, spacing, radius } = useAppTheme();
  const fundo = variante === "primario" ? colors.primary : "transparent";
  const cor =
    variante === "primario" ? colors.onPrimary : variante === "perigo" ? colors.danger : colors.primary;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      hitSlop={pequeno ? 6 : 0}
      style={({ pressed }) => [
        styles.base,
        {
          backgroundColor: fundo,
          borderColor: variante === "primario" ? colors.primary : colors.border,
          borderRadius: radius.sm,
          paddingVertical: pequeno ? spacing.xs : spacing.sm,
          paddingHorizontal: pequeno ? spacing.sm : spacing.md,
          opacity: disabled ? 0.4 : pressed ? 0.7 : 1,
        },
      ]}
      {...rest}
    >
      <ThemedText variant={pequeno ? "caption" : "body"} style={{ color: cor, fontWeight: "600" }}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { alignItems: "center", justifyContent: "center", borderWidth: StyleSheet.hairlineWidth },
});
