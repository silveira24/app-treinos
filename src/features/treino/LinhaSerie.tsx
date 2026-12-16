import type { Ref } from "react";
import { StyleSheet, TextInput, View, type HostInstance } from "react-native";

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
  /** Ref do contêiner (usada para rolar a tela até a próxima série). */
  alvoRolagem?: Ref<HostInstance>;
};

/** Uma série do treino: reps e carga (−/+), e o botão de marcar/desmarcar. */
export function LinhaSerie({ alvoRolagem, ...p }: Props) {
  const { colors, spacing, radius } = useAppTheme();
  const destaque = p.proxima && !p.feita;
  return (
    <View
      ref={alvoRolagem}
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
        {/* Botão largo: marcar a série é o toque mais frequente entre as séries. */}
        <View style={styles.marcar}>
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
      </View>

      {p.feita ? (
        <ThemedText testID={`feita-${p.idTeste}`} style={styles.feita}>
          {p.feita.reps} reps × {formatarCarga(p.feita.cargaKg)} kg
        </ThemedText>
      ) : (
        <View style={[styles.linha, { columnGap: spacing.md, rowGap: spacing.sm, flexWrap: "wrap" }]}>
          <View style={[styles.linha, { gap: spacing.xs }]}>
            <Botao
              testID={`reps-menos-${p.idTeste}`}
              label="−"
              grande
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
              grande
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
              grande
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
              grande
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
  marcar: { minWidth: 112 },
  feita: { fontSize: 18, fontWeight: "600", fontVariant: ["tabular-nums"] },
  valor: { minWidth: 36, textAlign: "center", fontSize: 24, lineHeight: 30, fontWeight: "700" },
  input: { minWidth: 76, height: 48, borderWidth: 1, fontSize: 20, fontWeight: "700", textAlign: "center" },
});
