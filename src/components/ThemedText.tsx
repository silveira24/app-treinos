import { Text, type TextProps } from "react-native";

import { useAppTheme, type TypographyVariant } from "@/theme";

type Props = TextProps & {
  variant?: TypographyVariant;
  muted?: boolean;
};

/** Texto que já usa a tipografia e a cor do tema. */
export function ThemedText({ variant = "body", muted = false, style, ...rest }: Props) {
  const { colors, typography } = useAppTheme();
  return (
    <Text
      style={[typography[variant], { color: muted ? colors.textMuted : colors.text }, style]}
      {...rest}
    />
  );
}
