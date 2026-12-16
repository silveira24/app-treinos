/** Normaliza texto para busca: minúsculas e sem acentos. */
export function normalizar(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();
}

/** Filtra por nome ou grupo muscular, ignorando maiúsculas e acentos. */
export function filtrarExercicios<T extends { nome: string; grupoMuscular: string }>(
  lista: readonly T[],
  busca: string,
): T[] {
  const termo = normalizar(busca);
  if (!termo) return [...lista];
  return lista.filter(
    (e) => normalizar(e.nome).includes(termo) || normalizar(e.grupoMuscular).includes(termo),
  );
}
