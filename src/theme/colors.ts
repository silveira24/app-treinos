// Paleta de cores do app. Cada cor existe nas versões clara e escura.
export type ColorPalette = {
  background: string;
  surface: string;
  text: string;
  textMuted: string;
  primary: string;
  onPrimary: string;
  border: string;
  danger: string;
};

export const lightColors: ColorPalette = {
  background: "#F5F6F8",
  surface: "#FFFFFF",
  text: "#111418",
  textMuted: "#5F6670",
  primary: "#1F6FEB",
  onPrimary: "#FFFFFF",
  border: "#DDE1E6",
  danger: "#D1242F",
};

export const darkColors: ColorPalette = {
  background: "#0D1117",
  surface: "#161B22",
  text: "#E6EDF3",
  textMuted: "#8B949E",
  primary: "#4C8DFF",
  onPrimary: "#0D1117",
  border: "#30363D",
  danger: "#F85149",
};
