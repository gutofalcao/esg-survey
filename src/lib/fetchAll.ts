const PAGE = 1000;

interface Page<T> { data: T[] | null; error: { message: string } | null }

/**
 * Lê todas as linhas de uma consulta. A API devolve no máximo 1.000 por chamada, sem avisar que cortou:
 * um inventário grande apareceria incompleto. A consulta precisa ter ordenação estável.
 */
export async function fetchAll<T>(page: (from: number, to: number) => PromiseLike<Page<T>>): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await page(from, from + PAGE - 1);
    if (error) throw new Error(error.message);
    rows.push(...(data ?? []));
    if (!data || data.length < PAGE) return rows;
  }
}
