import { Stack, ThemeProvider } from "expo-router";
import { StatusBar } from "expo-status-bar";

import { DatabaseProvider } from "@/db";
import { RetomadaProvider } from "@/features/treino/RetomadaProvider";
import { TimerProvider } from "@/features/treino/TimerProvider";
import { navigationTheme, useAppTheme } from "@/theme";

export default function RootLayout() {
  const { isDark } = useAppTheme();

  return (
    <ThemeProvider value={navigationTheme(isDark)}>
      <StatusBar style="auto" />
      <DatabaseProvider>
        <RetomadaProvider>
          <TimerProvider>
            <Stack>
              <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
              <Stack.Screen name="ficha/[id]" options={{ title: "Editar ficha" }} />
              <Stack.Screen name="treino" options={{ title: "Treino em andamento" }} />
              <Stack.Screen name="historico/[id]" options={{ title: "Detalhe do treino" }} />
              <Stack.Screen name="exercicio/[id]" options={{ title: "Exercício", presentation: "modal" }} />
            </Stack>
          </TimerProvider>
        </RetomadaProvider>
      </DatabaseProvider>
    </ThemeProvider>
  );
}
