// Espaçamentos (múltiplos de 4) e tipografia usados em todo o app.
export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
} as const;

export const radius = {
  sm: 6,
  md: 12,
} as const;

export const typography = {
  title: { fontSize: 24, fontWeight: "700", lineHeight: 30 },
  subtitle: { fontSize: 18, fontWeight: "600", lineHeight: 24 },
  body: { fontSize: 16, fontWeight: "400", lineHeight: 22 },
  caption: { fontSize: 13, fontWeight: "400", lineHeight: 18 },
} as const;

export type TypographyVariant = keyof typeof typography;
