import { useCallback, useState } from "react";
import { FlatList, Modal, Pressable, StyleSheet, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Botao } from "@/components/Botao";
import { Carregando } from "@/components/Carregando";
import { EstadoVazio } from "@/components/EstadoVazio";
import { TelaErro } from "@/components/TelaErro";
import { ThemedText } from "@/components/ThemedText";
import { useRepos } from "@/db";
import { useCarga } from "@/lib/useCarga";
import { useAppTheme } from "@/theme";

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
  const [busca, setBusca] = useState("");
  const [selecionados, setSelecionados] = useState<number[]>([]);
  const { carga, tentarDeNovo } = useCarga(useCallback(() => exercicios.listar(), [exercicios]));
  const lista = carga.estado === "pronto" ? carga.dados : null;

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
            paddingHorizontal: spacing.sm,
            minHeight: 48,
            fontSize: 16,
          }}
        />
        {carga.estado === "carregando" ? (
          <Carregando />
        ) : carga.estado === "erro" ? (
          <TelaErro
            titulo="Não foi possível carregar os exercícios"
            erro={carga.erro}
            onTentarDeNovo={tentarDeNovo}
          />
        ) : (
          <FlatList
            style={styles.lista}
            data={filtrados}
            keyExtractor={(e) => String(e.id)}
            keyboardShouldPersistTaps="handled"
            ListEmptyComponent={
              <EstadoVazio
                testID="seletor-vazio"
                titulo="Nenhum exercício encontrado."
                mensagem={
                  busca.trim()
                    ? "Confira a grafia ou busque pelo grupo muscular. Exercícios novos são cadastrados na aba Exercícios."
                    : "O catálogo está vazio. Cadastre exercícios na aba Exercícios."
                }
                acao={busca.trim() ? { label: "Limpar busca", onPress: () => setBusca("") } : undefined}
              />
            }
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
