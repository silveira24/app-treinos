import { StyleSheet, TextInput, View } from "react-native";

import { Botao } from "@/components/Botao";
import { ThemedText } from "@/components/ThemedText";
import { useAppTheme } from "@/theme";

import { formatarCarga } from "./carga";

export type Rascunho = { reps: number; cargaTexto: string };

type Props = {
  /** Sufixo estável dos testIDs: "b1-A1" (bloco 1, exercício A, série 1). */
  idTeste: string;
  /** Texto da série: "Série 1" ou "A1 · Rosca direta". */
  titulo: string;
  faixa: string;
  feita: { reps: number; cargaKg: number } | null;
  proxima: boolean;
  valores: Rascunho;
  ocupado: boolean;
  onReps: (delta: number) => void;
  onCarga: (passos: number) => void;
  onCargaTexto: (texto: string) => void;
  onCargaConfirmar: () => void;
  onAlternar: () => void;
};

/** Uma série do treino: reps e carga (−/+), e o botão de marcar/desmarcar. */
export function LinhaSerie(p: Props) {
  const { colors, spacing, radius } = useAppTheme();
  const destaque = p.proxima && !p.feita;
  return (
    <View
      testID={`serie-${p.idTeste}`}
      style={{
        borderColor: destaque ? colors.primary : colors.border,
        borderWidth: destaque ? 2 : StyleSheet.hairlineWidth,
        borderRadius: radius.sm,
        padding: spacing.sm,
        gap: spacing.xs,
        opacity: p.feita ? 0.75 : 1,
      }}
    >
      <View style={[styles.linha, { gap: spacing.sm }]}>
        <View style={styles.flex}>
          <ThemedText style={{ fontWeight: "600" }}>{p.titulo}</ThemedText>
          <ThemedText variant="caption" muted>
            {destaque ? "Próxima · " : ""}
            {p.faixa} reps
          </ThemedText>
        </View>
        <Botao
          testID={`marcar-${p.idTeste}`}
          label={p.feita ? "✓ Feita" : "Marcar"}
          variante={p.feita ? "secundario" : "primario"}
          accessibilityLabel={`${p.feita ? "Desmarcar" : "Marcar"} ${p.titulo}`}
          accessibilityState={{ checked: !!p.feita, disabled: p.ocupado }}
          disabled={p.ocupado}
          onPress={p.onAlternar}
        />
      </View>

      {p.feita ? (
        <ThemedText testID={`feita-${p.idTeste}`}>
          {p.feita.reps} reps × {formatarCarga(p.feita.cargaKg)} kg
        </ThemedText>
      ) : (
        <View style={[styles.linha, { gap: spacing.md, flexWrap: "wrap" }]}>
          <View style={[styles.linha, { gap: spacing.xs }]}>
            <Botao
              testID={`reps-menos-${p.idTeste}`}
              label="−"
              pequeno
              accessibilityLabel={`Menos reps ${p.titulo}`}
              onPress={() => p.onReps(-1)}
            />
            <ThemedText
              testID={`reps-${p.idTeste}`}
              accessibilityLabel={`Reps ${p.titulo}`}
              style={[styles.valor, { color: colors.text }]}
            >
              {p.valores.reps}
            </ThemedText>
            <Botao
              testID={`reps-mais-${p.idTeste}`}
              label="+"
              pequeno
              accessibilityLabel={`Mais reps ${p.titulo}`}
              onPress={() => p.onReps(1)}
            />
            <ThemedText variant="caption" muted>
              reps
            </ThemedText>
          </View>
          <View style={[styles.linha, { gap: spacing.xs }]}>
            <Botao
              testID={`carga-menos-${p.idTeste}`}
              label="−0,5"
              pequeno
              accessibilityLabel={`Menos carga ${p.titulo}`}
              onPress={() => p.onCarga(-1)}
            />
            <TextInput
              testID={`carga-${p.idTeste}`}
              accessibilityLabel={`Carga ${p.titulo}`}
              value={p.valores.cargaTexto}
              onChangeText={p.onCargaTexto}
              onEndEditing={p.onCargaConfirmar}
              onSubmitEditing={p.onCargaConfirmar}
              keyboardType="decimal-pad"
              returnKeyType="done"
              selectTextOnFocus
              maxLength={6}
              style={[
                styles.input,
                {
                  color: colors.text,
                  borderColor: colors.border,
                  backgroundColor: colors.background,
                  borderRadius: radius.sm,
                },
              ]}
            />
            <Botao
              testID={`carga-mais-${p.idTeste}`}
              label="+0,5"
              pequeno
              accessibilityLabel={`Mais carga ${p.titulo}`}
              onPress={() => p.onCarga(1)}
            />
            <ThemedText variant="caption" muted>
              kg
            </ThemedText>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  linha: { flexDirection: "row", alignItems: "center" },
  valor: { minWidth: 32, textAlign: "center", fontSize: 18, fontWeight: "600" },
  input: { minWidth: 64, height: 40, borderWidth: 1, fontSize: 16, textAlign: "center" },
});
