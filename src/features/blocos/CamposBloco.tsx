import { StyleSheet, View } from "react-native";

import { Botao } from "@/components/Botao";
import { ThemedText } from "@/components/ThemedText";
import { useAppTheme } from "@/theme";

import { CampoNumero } from "./CampoNumero";
import { formatarDescanso, lerDescanso, passoDescanso, passoSeries, PASSO_DESCANSO } from "./formato";

/** Séries e descanso digitados (texto), antes de validar. */
export type RascunhoParametros = { series: string; descanso: string };
/** Faixa de reps digitada (texto), antes de validar. */
export type RascunhoReps = { min: string; max: string };

/** Linha "rótulo  [−] campo [+]" com alvos de toque grandes. */
function LinhaPasso({
  rotulo,
  dica,
  children,
  menos,
  mais,
}: {
  rotulo: string;
  dica?: string;
  children: React.ReactNode;
  menos: { label: string; accessibilityLabel: string; testID: string; onPress: () => void };
  mais: { label: string; accessibilityLabel: string; testID: string; onPress: () => void };
}) {
  const { spacing } = useAppTheme();
  return (
    <View style={{ gap: spacing.xs }}>
      <ThemedText style={{ fontWeight: "600" }}>{rotulo}</ThemedText>
      <View style={[styles.linha, { gap: spacing.sm }]}>
        <Botao pequeno {...menos} />
        {children}
        <Botao pequeno {...mais} />
        {dica ? (
          <ThemedText variant="caption" muted style={styles.flex}>
            {dica}
          </ThemedText>
        ) : null}
      </View>
    </View>
  );
}

/** Séries (−/+ de 1) e descanso (−/+ de 15 s, em m:ss; aceita digitar segundos). */
export function CamposParametros({
  valor,
  onChange,
}: {
  valor: RascunhoParametros;
  onChange: (v: RascunhoParametros) => void;
}) {
  const { spacing } = useAppTheme();
  return (
    <View style={{ gap: spacing.md }}>
      <LinhaPasso
        rotulo="Séries"
        menos={{
          label: "−",
          accessibilityLabel: "Menos uma série",
          testID: "series-menos",
          onPress: () => onChange({ ...valor, series: passoSeries(valor.series, -1) }),
        }}
        mais={{
          label: "+",
          accessibilityLabel: "Mais uma série",
          testID: "series-mais",
          onPress: () => onChange({ ...valor, series: passoSeries(valor.series, 1) }),
        }}
      >
        <CampoNumero
          rotulo=""
          testID="campo-series"
          accessibilityLabel="Séries"
          valor={valor.series}
          onChange={(series) => onChange({ ...valor, series })}
        />
      </LinhaPasso>
      <LinhaPasso
        rotulo="Descanso"
        dica="min:seg"
        menos={{
          label: `−${PASSO_DESCANSO}s`,
          accessibilityLabel: `Menos ${PASSO_DESCANSO} segundos de descanso`,
          testID: "descanso-menos",
          onPress: () => onChange({ ...valor, descanso: passoDescanso(valor.descanso, -PASSO_DESCANSO) }),
        }}
        mais={{
          label: `+${PASSO_DESCANSO}s`,
          accessibilityLabel: `Mais ${PASSO_DESCANSO} segundos de descanso`,
          testID: "descanso-mais",
          onPress: () => onChange({ ...valor, descanso: passoDescanso(valor.descanso, PASSO_DESCANSO) }),
        }}
      >
        <CampoNumero
          rotulo=""
          testID="campo-descanso"
          accessibilityLabel="Descanso"
          largura={84}
          valor={valor.descanso}
          onChange={(descanso) => onChange({ ...valor, descanso })}
          onConfirmar={() => {
            // Digitou segundos ("90")? Mostra em m:ss ("1:30").
            const seg = lerDescanso(valor.descanso);
            if (seg !== null) onChange({ ...valor, descanso: formatarDescanso(seg) });
          }}
        />
      </LinhaPasso>
    </View>
  );
}

/** Reps mín. – máx. de um exercício. */
export function CamposReps({
  nome,
  valor,
  onChange,
  idTeste,
}: {
  /** Nome do exercício (rótulos de acessibilidade). */
  nome: string;
  valor: RascunhoReps;
  onChange: (v: RascunhoReps) => void;
  /** Sufixo dos testIDs (ex.: "A" → reps-min-A). */
  idTeste: string;
}) {
  const { spacing } = useAppTheme();
  return (
    <View style={[styles.linha, { gap: spacing.sm }]}>
      <CampoNumero
        rotulo="Reps mín."
        testID={`reps-min-${idTeste}`}
        accessibilityLabel={`Reps mínimas de ${nome}`}
        valor={valor.min}
        onChange={(min) => onChange({ ...valor, min })}
      />
      <ThemedText muted style={{ marginTop: spacing.lg }}>
        –
      </ThemedText>
      <CampoNumero
        rotulo="Reps máx."
        testID={`reps-max-${idTeste}`}
        accessibilityLabel={`Reps máximas de ${nome}`}
        valor={valor.max}
        onChange={(max) => onChange({ ...valor, max })}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  linha: { flexDirection: "row", alignItems: "center" },
});
