import { router, Stack } from "expo-router";
import { useEffect, useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";

import { Carregando } from "@/components/Carregando";
import { TelaErro } from "@/components/TelaErro";
import { ThemedText } from "@/components/ThemedText";
import { useRepos } from "@/db";
import { GRUPOS_MUSCULARES } from "@/db/seed";
import { confirmarDestrutivo } from "@/lib/confirmar";
import { tentar } from "@/lib/erros";
import { useAppTheme } from "@/theme";

import { mensagemErroAoSalvar, validarExercicio } from "./catalogo";

type Props = {
  /** `null` = criar um exercício novo. */
  id: number | null;
};

type Estado = "carregando" | "pronto" | "nao-encontrado" | { erro: unknown };

/** Formulário de criar/editar exercício, com o botão de apagar na edição. */
export function FormularioExercicio({ id }: Props) {
  const { exercicios } = useRepos();
  const { colors, spacing, radius, typography } = useAppTheme();
  const [estado, setEstado] = useState<Estado>(id === null ? "pronto" : "carregando");
  const [nome, setNome] = useState("");
  const [grupoMuscular, setGrupoMuscular] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  // Incrementa para tentar carregar de novo depois de um erro.
  const [tentativa, setTentativa] = useState(0);

  useEffect(() => {
    if (id === null) return;
    let ativo = true;
    exercicios
      .buscarPorId(id)
      .then((e) => {
        if (!ativo) return;
        if (!e) return setEstado("nao-encontrado");
        setNome(e.nome);
        setGrupoMuscular(e.grupoMuscular);
        setEstado("pronto");
      })
      .catch((erro) => {
        console.error("[app-treinos] Erro ao carregar exercício:", erro);
        if (ativo) setEstado({ erro });
      });
    return () => {
      ativo = false;
    };
  }, [exercicios, id, tentativa]);

  const titulo = id === null ? "Novo exercício" : "Editar exercício";

  if (typeof estado === "object") {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        <Stack.Screen options={{ title: titulo }} />
        <TelaErro
          titulo="Não foi possível abrir o exercício"
          erro={estado.erro}
          onTentarDeNovo={() => {
            setEstado("carregando");
            setTentativa((n) => n + 1);
          }}
        />
      </View>
    );
  }
  if (estado !== "pronto") {
    return (
      <View style={{ padding: spacing.md }}>
        <Stack.Screen options={{ title: titulo }} />
        {estado === "carregando" ? <Carregando /> : <ThemedText muted>Exercício não encontrado.</ThemedText>}
      </View>
    );
  }

  // Inclui o grupo atual caso ele não esteja na lista padrão (ex.: dado antigo).
  const grupos: string[] = [...GRUPOS_MUSCULARES];
  if (grupoMuscular && !grupos.includes(grupoMuscular)) grupos.push(grupoMuscular);

  async function salvar() {
    const dados = { nome, grupoMuscular };
    const invalido = validarExercicio(dados);
    if (invalido) return setErro(invalido);
    setSalvando(true);
    try {
      if (id === null) await exercicios.criar(dados);
      else await exercicios.atualizar(id, dados);
      router.back();
    } catch (e) {
      setErro(mensagemErroAoSalvar(e, nome));
      setSalvando(false);
    }
  }

  async function apagar() {
    if (id === null) return;
    const uso = await tentar(() => exercicios.estaEmUso(id));
    if (!uso.ok) return;
    if (uso.valor) {
      Alert.alert(
        "Não é possível apagar",
        `"${nome.trim()}" está em uma ficha ou no histórico de treinos. Remova-o das fichas antes de apagar; exercícios do histórico não podem ser apagados.`,
      );
      return;
    }
    confirmarDestrutivo("Apagar exercício?", `"${nome.trim()}" será removido do catálogo.`, async () => {
      await exercicios.apagar(id);
      router.back();
    });
  }

  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={{ padding: spacing.md, gap: spacing.md }}
      keyboardShouldPersistTaps="handled"
    >
      <Stack.Screen options={{ title: titulo }} />

      <View style={{ gap: spacing.xs }}>
        <ThemedText variant="subtitle">Nome</ThemedText>
        <TextInput
          value={nome}
          onChangeText={(t) => {
            setNome(t);
            setErro(null);
          }}
          placeholder="Ex.: Supino reto com barra"
          placeholderTextColor={colors.textMuted}
          accessibilityLabel="Nome do exercício"
          autoFocus={id === null}
          returnKeyType="done"
          style={[
            typography.body,
            {
              color: colors.text,
              backgroundColor: colors.surface,
              borderColor: colors.border,
              borderWidth: StyleSheet.hairlineWidth,
              borderRadius: radius.md,
              paddingHorizontal: spacing.md,
              minHeight: 48,
            },
          ]}
        />
      </View>

      <View style={{ gap: spacing.xs }}>
        <ThemedText variant="subtitle">Grupo muscular</ThemedText>
        <View style={[styles.chips, { gap: spacing.sm }]}>
          {grupos.map((g) => {
            const ativo = g === grupoMuscular;
            return (
              <Pressable
                key={g}
                accessibilityRole="radio"
                accessibilityState={{ selected: ativo }}
                onPress={() => {
                  setGrupoMuscular(g);
                  setErro(null);
                }}
                style={{
                  backgroundColor: ativo ? colors.primary : colors.surface,
                  borderColor: ativo ? colors.primary : colors.border,
                  borderWidth: 1,
                  borderRadius: radius.md,
                  paddingHorizontal: spacing.md,
                  minHeight: 48,
                  justifyContent: "center",
                }}
              >
                <ThemedText style={{ color: ativo ? colors.onPrimary : colors.text }}>{g}</ThemedText>
              </Pressable>
            );
          })}
        </View>
      </View>

      {erro ? (
        <ThemedText accessibilityRole="alert" style={{ color: colors.danger }}>
          {erro}
        </ThemedText>
      ) : null}

      <Pressable
        accessibilityRole="button"
        disabled={salvando}
        onPress={salvar}
        style={({ pressed }) => [
          styles.botao,
          {
            backgroundColor: colors.primary,
            padding: spacing.md,
            borderRadius: radius.md,
            opacity: pressed || salvando ? 0.7 : 1,
          },
        ]}
      >
        <ThemedText variant="subtitle" style={{ color: colors.onPrimary }}>
          Salvar
        </ThemedText>
      </Pressable>

      {id !== null ? (
        <Pressable
          accessibilityRole="button"
          onPress={apagar}
          style={({ pressed }) => [
            styles.botao,
            {
              borderColor: colors.danger,
              borderWidth: 1,
              padding: spacing.md,
              borderRadius: radius.md,
              opacity: pressed ? 0.7 : 1,
            },
          ]}
        >
          <ThemedText variant="subtitle" style={{ color: colors.danger }}>
            Apagar exercício
          </ThemedText>
        </Pressable>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: "row", flexWrap: "wrap" },
  botao: { alignItems: "center" },
});
