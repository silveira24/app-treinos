import { SQLiteProvider, useSQLiteContext, type SQLiteDatabase } from "expo-sqlite";
import { Suspense, useMemo, type ReactNode } from "react";
import { ActivityIndicator, View } from "react-native";

import { createExpoDb } from "./expoDb";
import { ReposProvider } from "./ReposProvider";
import { prepararBanco } from "./setup";

export const DATABASE_NAME = "treinos.db";

/** Roda antes de qualquer tela: WAL, chaves estrangeiras, migrações e seed. */
async function onInit(sqlite: SQLiteDatabase) {
  await sqlite.execAsync("PRAGMA journal_mode = WAL");
  await prepararBanco(createExpoDb(sqlite));
}

function ExpoReposProvider({ children }: { children: ReactNode }) {
  const sqlite = useSQLiteContext();
  const db = useMemo(() => createExpoDb(sqlite), [sqlite]);
  return <ReposProvider db={db}>{children}</ReposProvider>;
}

function Carregando() {
  return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
      <ActivityIndicator />
    </View>
  );
}

/** Abre o banco do app (expo-sqlite), prepara e expõe `useDb()`/`useRepos()`. */
export function DatabaseProvider({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<Carregando />}>
      <SQLiteProvider databaseName={DATABASE_NAME} onInit={onInit} useSuspense>
        <ExpoReposProvider>{children}</ExpoReposProvider>
      </SQLiteProvider>
    </Suspense>
  );
}
