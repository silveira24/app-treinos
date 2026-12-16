import { Stack, ThemeProvider } from "expo-router";
import { StatusBar } from "expo-status-bar";

import { navigationTheme, useAppTheme } from "@/theme";

export default function RootLayout() {
  const { isDark } = useAppTheme();

  return (
    <ThemeProvider value={navigationTheme(isDark)}>
      <StatusBar style="auto" />
      <Stack>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="ficha/[id]" options={{ title: "Editar ficha" }} />
        <Stack.Screen name="treino" options={{ title: "Treino em andamento" }} />
        <Stack.Screen name="historico/[id]" options={{ title: "Detalhe do treino" }} />
      </Stack>
    </ThemeProvider>
  );
}
