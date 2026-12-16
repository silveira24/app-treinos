// Lógica pura do catálogo de exercícios: busca, agrupamento e validação.
// Fica fora dos componentes para ser testada sem renderizar nada.
import type { Exercicio } from "@/db/repos";
import { GRUPOS_MUSCULARES } from "@/db/seed";

export type SecaoExercicios = { title: string; data: Exercicio[] };

/** Texto em minúsculas, sem acentos e sem espaços nas pontas ("Tríceps " → "triceps"). */
export function normalizar(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();
}

/** Exercícios cujo nome contém a busca (ignora maiúsculas e acentos). Busca vazia = todos. */
export function filtrarExercicios(lista: Exercicio[], busca: string): Exercicio[] {
  const termo = normalizar(busca);
  if (!termo) return lista;
  return lista.filter((e) => normalizar(e.nome).includes(termo));
}

/** Posição do grupo na ordem de GRUPOS_MUSCULARES; grupos desconhecidos vão para o fim. */
function ordemDoGrupo(grupo: string): number {
  const i = (GRUPOS_MUSCULARES as readonly string[]).indexOf(grupo);
  return i === -1 ? GRUPOS_MUSCULARES.length : i;
}

/**
 * Agrupa por grupo muscular no formato do `SectionList`.
 * Seções na ordem de GRUPOS_MUSCULARES (desconhecidos por último, em ordem alfabética);
 * exercícios em ordem alfabética dentro de cada seção. Seções vazias não aparecem.
 */
export function agruparPorGrupo(lista: Exercicio[]): SecaoExercicios[] {
  const porGrupo = new Map<string, Exercicio[]>();
  for (const e of lista) {
    const grupo = porGrupo.get(e.grupoMuscular);
    if (grupo) grupo.push(e);
    else porGrupo.set(e.grupoMuscular, [e]);
  }
  return [...porGrupo.entries()]
    .sort(([a], [b]) => ordemDoGrupo(a) - ordemDoGrupo(b) || a.localeCompare(b, "pt-BR"))
    .map(([title, data]) => ({
      title,
      data: [...data].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR")),
    }));
}

/** Atalho: filtra pela busca e agrupa. */
export function secoesDoCatalogo(lista: Exercicio[], busca: string): SecaoExercicios[] {
  return agruparPorGrupo(filtrarExercicios(lista, busca));
}

export type DadosFormulario = { nome: string; grupoMuscular: string };

/** Valida o formulário. Retorna a mensagem de erro ou `null` se estiver ok. */
export function validarExercicio(dados: DadosFormulario): string | null {
  if (!dados.nome.trim()) return "Informe o nome do exercício.";
  if (!dados.grupoMuscular.trim()) return "Escolha o grupo muscular.";
  return null;
}

/** Traduz um erro do banco ao salvar para uma mensagem amigável. */
export function mensagemErroAoSalvar(erro: unknown, nome: string): string {
  const msg = erro instanceof Error ? erro.message : String(erro);
  if (/UNIQUE/i.test(msg)) return `Já existe um exercício chamado "${nome.trim()}".`;
  return "Não foi possível salvar o exercício. Tente novamente.";
}
