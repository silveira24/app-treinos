import { Stack, ThemeProvider, type ErrorBoundaryProps } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { StyleSheet } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";

import { TelaErro } from "@/components/TelaErro";
import { DatabaseProvider } from "@/db";
import { RetomadaProvider } from "@/features/treino/RetomadaProvider";
import { TimerProvider } from "@/features/treino/TimerProvider";
import { navigationTheme, useAppTheme } from "@/theme";

/**
 * Rede de segurança: um erro inesperado ao desenhar qualquer tela cai aqui em vez
 * de derrubar o app. "Tentar de novo" desenha a tela outra vez.
 */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  return (
    <TelaErro
      telaCheia
      titulo="Algo deu errado"
      mensagem="O app encontrou um erro inesperado. Seus treinos salvos não foram perdidos."
      erro={error}
      onTentarDeNovo={retry}
    />
  );
}

export default function RootLayout() {
  const { isDark } = useAppTheme();

  return (
    // Raiz dos gestos (arrastar para reordenar os blocos da ficha).
    <GestureHandlerRootView style={styles.raiz}>
      <ThemeProvider value={navigationTheme(isDark)}>
        <StatusBar style="auto" />
        <DatabaseProvider>
          <RetomadaProvider>
            <TimerProvider>
              <Stack>
                <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
                <Stack.Screen name="ficha/[id]" options={{ title: "Ficha" }} />
                <Stack.Screen name="bloco/escolher" options={{ title: "Adicionar exercício" }} />
                <Stack.Screen name="bloco/novo" options={{ title: "Novo exercício" }} />
                <Stack.Screen name="bloco/[blocoId]" options={{ title: "Editar bloco" }} />
                <Stack.Screen name="treino" options={{ title: "Treino em andamento" }} />
                <Stack.Screen name="historico/[id]" options={{ title: "Detalhe do treino" }} />
                <Stack.Screen name="exercicio/[id]" options={{ title: "Exercício", presentation: "modal" }} />
              </Stack>
            </TimerProvider>
          </RetomadaProvider>
        </DatabaseProvider>
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({ raiz: { flex: 1 } });
