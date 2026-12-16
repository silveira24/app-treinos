import { SQLiteProvider, useSQLiteContext, type SQLiteDatabase } from "expo-sqlite";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { StyleSheet, View } from "react-native";

import { Carregando } from "@/components/Carregando";
import { TelaErro } from "@/components/TelaErro";
import { useAppTheme } from "@/theme";

import { BANCO_INICIAL_ASSET_ID } from "./bancoInicial";
import { createExpoDb } from "./expoDb";
import { ReposProvider } from "./ReposProvider";
import { prepararBanco } from "./setup";

export const DATABASE_NAME = "treinos.db";

// Sem forceOverwrite: só copia o banco inicial se o aparelho ainda não tiver o treinos.db.
const assetSource = BANCO_INICIAL_ASSET_ID === undefined ? undefined : { assetId: BANCO_INICIAL_ASSET_ID };

/** Roda antes de qualquer tela: WAL, chaves estrangeiras, migrações e seed. */
async function onInit(sqlite: SQLiteDatabase) {
  await sqlite.execAsync("PRAGMA journal_mode = WAL");
  await prepararBanco(createExpoDb(sqlite));
}

function ExpoReposProvider({ children, onPronto }: { children: ReactNode; onPronto: () => void }) {
  const sqlite = useSQLiteContext();
  const db = useMemo(() => createExpoDb(sqlite), [sqlite]);
  // Só monta depois que o banco abriu e o onInit terminou.
  useEffect(onPronto, [onPronto]);
  return <ReposProvider db={db}>{children}</ReposProvider>;
}

/**
 * Abre o banco do app (expo-sqlite), prepara e expõe `useDb()`/`useRepos()`.
 * Enquanto abre, mostra "carregando"; se abrir/migrar falhar, mostra uma tela de
 * erro com "Tentar de novo" (que monta o provider de novo e reabre o banco).
 */
export function DatabaseProvider({ children }: { children: ReactNode }) {
  const { colors } = useAppTheme();
  const [erro, setErro] = useState<Error | null>(null);
  const [tentativa, setTentativa] = useState(0);
  const [pronto, setPronto] = useState(false);
  const marcarPronto = useCallback(() => setPronto(true), []);
  // O SQLiteProvider chama onError durante a própria renderização: adia o setState
  // para não atualizar este componente no meio da renderização de outro.
  const onError = useCallback((e: Error) => {
    setTimeout(() => {
      console.error("[app-treinos] Erro ao abrir o banco:", e);
      setErro(e);
    }, 0);
  }, []);

  if (erro) {
    return (
      <TelaErro
        telaCheia
        titulo="Não foi possível abrir os dados"
        mensagem="O banco de dados do app não abriu. Seus treinos continuam salvos no aparelho. Tente de novo; se continuar, feche e reabra o app."
        erro={erro}
        onTentarDeNovo={() => {
          setErro(null);
          setPronto(false);
          setTentativa((n) => n + 1);
        }}
      />
    );
  }

  // Sem Suspense: o modo Suspense do expo-sqlite guarda a promessa de abertura e não
  // permite tentar de novo. O SQLiteProvider não renderiza nada até o banco estar
  // pronto; enquanto isso, o "carregando" cobre a tela.
  return (
    <View style={[styles.flex, { backgroundColor: colors.background }]}>
      <SQLiteProvider
        key={tentativa}
        databaseName={DATABASE_NAME}
        assetSource={assetSource}
        onInit={onInit}
        onError={onError}
      >
        <ExpoReposProvider onPronto={marcarPronto}>{children}</ExpoReposProvider>
      </SQLiteProvider>
      {!pronto && (
        <View style={[StyleSheet.absoluteFill, styles.centro, { backgroundColor: colors.background }]}>
          <Carregando texto="Abrindo seus dados…" />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  centro: { alignItems: "center", justifyContent: "center" },
});
