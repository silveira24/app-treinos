import { Pressable, StyleSheet, type PressableProps } from "react-native";

import { ThemedText } from "@/components/ThemedText";
import { useAppTheme } from "@/theme";

type Variante = "primario" | "secundario" | "perigo";

type Props = Omit<PressableProps, "children" | "style"> & {
  label: string;
  variante?: Variante;
  /** Botão compacto (ex.: ↑ ↓ dentro de um bloco): menos espaço interno, mesmo alvo mínimo de toque. */
  pequeno?: boolean;
  /** Texto maior (ex.: −/+ de reps e carga na tela do treino). */
  grande?: boolean;
};

/** Alvo de toque mínimo (Material: 48dp), pensado para usar com uma mão na academia. */
export const ALVO_MINIMO = 48;

/** Botão simples do app (primário, secundário ou perigo). */
export function Botao({
  label,
  variante = "secundario",
  pequeno = false,
  grande = false,
  disabled,
  ...rest
}: Props) {
  const { colors, spacing, radius } = useAppTheme();
  const fundo = variante === "primario" ? colors.primary : "transparent";
  const cor =
    variante === "primario" ? colors.onPrimary : variante === "perigo" ? colors.danger : colors.primary;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      style={({ pressed }) => [
        styles.base,
        {
          backgroundColor: fundo,
          borderColor: variante === "primario" ? colors.primary : colors.border,
          borderRadius: radius.sm,
          minHeight: ALVO_MINIMO,
          minWidth: ALVO_MINIMO,
          paddingVertical: pequeno ? spacing.xs : spacing.sm,
          paddingHorizontal: pequeno ? spacing.sm : spacing.md,
          opacity: disabled ? 0.4 : pressed ? 0.7 : 1,
        },
      ]}
      {...rest}
    >
      <ThemedText
        variant={grande ? "subtitle" : "body"}
        style={{ color: cor, fontWeight: grande ? "700" : "600" }}
      >
        {label}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { alignItems: "center", justifyContent: "center", borderWidth: StyleSheet.hairlineWidth },
});
