import { useEffect, useState } from "react";
import { FlatList, Modal, Pressable, StyleSheet, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ThemedText } from "@/components/ThemedText";
import { useRepos, type Exercicio } from "@/db";
import { useAppTheme } from "@/theme";

import { Botao } from "@/components/Botao";
import { filtrarExercicios } from "./busca";

type Props = {
  titulo: string;
  onCancelar: () => void;
  /** Ids escolhidos, na ordem em que foram marcados. */
  onConfirmar: (exercicioIds: number[]) => void;
};

/**
 * Seletor de exercícios do catálogo (modal em tela cheia), com busca e
 * seleção múltipla. Renderize só quando for mostrar.
 */
export function SeletorExercicios({ titulo, onCancelar, onConfirmar }: Props) {
  const { exercicios } = useRepos();
  const { colors, spacing, radius } = useAppTheme();
  const insets = useSafeAreaInsets();
  const [lista, setLista] = useState<Exercicio[] | null>(null);
  const [busca, setBusca] = useState("");
  const [selecionados, setSelecionados] = useState<number[]>([]);

  useEffect(() => {
    let ativo = true;
    exercicios.listar().then((l) => {
      if (ativo) setLista(l);
    });
    return () => {
      ativo = false;
    };
  }, [exercicios]);

  function alternar(id: number) {
    setSelecionados((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  }

  const filtrados = lista ? filtrarExercicios(lista, busca) : [];

  return (
    <Modal animationType="slide" onRequestClose={onCancelar}>
      <View
        style={[
          styles.tela,
          {
            backgroundColor: colors.background,
            paddingTop: insets.top + spacing.md,
            // No Android (edge-to-edge) o inset de baixo inclui o teclado aberto, que já
            // encolhe a janela: sem limite, a lista some enquanto se digita a busca.
            paddingBottom: Math.min(insets.bottom, 48) + spacing.md,
            paddingHorizontal: spacing.md,
            gap: spacing.md,
          },
        ]}
      >
        <ThemedText variant="title">{titulo}</ThemedText>
        <TextInput
          testID="buscar-exercicio"
          accessibilityLabel="Buscar exercício"
          placeholder="Buscar por nome ou grupo"
          placeholderTextColor={colors.textMuted}
          value={busca}
          onChangeText={setBusca}
          autoCorrect={false}
          style={{
            color: colors.text,
            backgroundColor: colors.surface,
            borderColor: colors.border,
            borderWidth: 1,
            borderRadius: radius.sm,
            padding: spacing.sm,
            fontSize: 16,
          }}
        />
        {lista === null ? (
          <ThemedText muted>Carregando…</ThemedText>
        ) : (
          <FlatList
            style={styles.lista}
            data={filtrados}
            keyExtractor={(e) => String(e.id)}
            keyboardShouldPersistTaps="handled"
            ListEmptyComponent={<ThemedText muted>Nenhum exercício encontrado.</ThemedText>}
            renderItem={({ item }) => {
              const marcado = selecionados.includes(item.id);
              return (
                <Pressable
                  testID={`exercicio-${item.id}`}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: marcado }}
                  accessibilityLabel={item.nome}
                  onPress={() => alternar(item.id)}
                  style={[
                    styles.item,
                    {
                      borderBottomColor: colors.border,
                      paddingVertical: spacing.sm,
                      gap: spacing.sm,
                    },
                  ]}
                >
                  <View style={styles.itemTexto}>
                    <ThemedText>{item.nome}</ThemedText>
                    <ThemedText variant="caption" muted>
                      {item.grupoMuscular}
                    </ThemedText>
                  </View>
                  <ThemedText variant="subtitle" style={{ color: colors.primary }}>
                    {marcado ? `✓ ${selecionados.indexOf(item.id) + 1}` : "○"}
                  </ThemedText>
                </Pressable>
              );
            }}
          />
        )}
        <ThemedText variant="caption" muted>
          Escolha 2 ou mais para formar um composto (bi-set, tri-set).
        </ThemedText>
        <View style={[styles.botoes, { gap: spacing.sm }]}>
          <Botao label="Cancelar" onPress={onCancelar} />
          <Botao
            testID="confirmar-selecao"
            label={`Adicionar (${selecionados.length})`}
            variante="primario"
            disabled={selecionados.length === 0}
            onPress={() => onConfirmar(selecionados)}
          />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  tela: { flex: 1 },
  lista: { flex: 1 },
  item: { flexDirection: "row", alignItems: "center", borderBottomWidth: StyleSheet.hairlineWidth },
  itemTexto: { flex: 1 },
  botoes: { flexDirection: "row", justifyContent: "flex-end" },
});
