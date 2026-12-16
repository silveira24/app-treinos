import { StyleSheet, TextInput, View } from "react-native";

import { Botao } from "@/components/Botao";
import { ThemedText } from "@/components/ThemedText";
import { useAppTheme } from "@/theme";

/** Valores em edição de uma série ainda não feita. */
export type Rascunho = { reps: number; cargaTexto: string };

type Props = {
  valores: Rascunho;
  /** Usado nos rótulos de acessibilidade: "Supino" ou "Rosca". */
  nome: string;
  onReps: (delta: number) => void;
  onCarga: (passos: number) => void;
  onCargaTexto: (texto: string) => void;
  onCargaConfirmar: () => void;
};

/** Reps (−/+) e carga (−0,5 / campo / +0,5) da série atual, em tamanho grande. */
export function ControlesSerie({ valores, nome, ...p }: Props) {
  const { colors, spacing, radius } = useAppTheme();
  return (
    <View style={{ gap: spacing.md }}>
      <View style={[styles.linha, { gap: spacing.sm }]}>
        <ThemedText muted style={styles.unidade}>
          Reps
        </ThemedText>
        <Botao
          testID="reps-menos"
          label="−"
          grande
          accessibilityLabel={`Menos reps ${nome}`}
          onPress={() => p.onReps(-1)}
        />
        <ThemedText
          testID="reps"
          accessibilityLabel={`Reps ${nome}`}
          style={[styles.valor, { color: colors.text }]}
        >
          {valores.reps}
        </ThemedText>
        <Botao
          testID="reps-mais"
          label="+"
          grande
          accessibilityLabel={`Mais reps ${nome}`}
          onPress={() => p.onReps(1)}
        />
      </View>
      <View style={[styles.linha, { gap: spacing.sm }]}>
        <ThemedText muted style={styles.unidade}>
          Carga
        </ThemedText>
        <Botao
          testID="carga-menos"
          label="−0,5"
          grande
          pequeno
          accessibilityLabel={`Menos carga ${nome}`}
          onPress={() => p.onCarga(-1)}
        />
        <TextInput
          testID="carga"
          accessibilityLabel={`Carga ${nome}`}
          value={valores.cargaTexto}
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
          testID="carga-mais"
          label="+0,5"
          grande
          pequeno
          accessibilityLabel={`Mais carga ${nome}`}
          onPress={() => p.onCarga(1)}
        />
        <ThemedText muted>kg</ThemedText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  linha: { flexDirection: "row", alignItems: "center" },
  unidade: { width: 52 },
  valor: { minWidth: 56, textAlign: "center", fontSize: 32, lineHeight: 40, fontWeight: "700" },
  input: { minWidth: 88, height: 56, borderWidth: 1, fontSize: 26, fontWeight: "700", textAlign: "center" },
});
