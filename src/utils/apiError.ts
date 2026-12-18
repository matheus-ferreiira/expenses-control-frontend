/** Primeira mensagem de validação (422) da API, pronta para mostrar; null quando o erro é outro. */
export function firstApiError(e: unknown): string | null {
  const errors = (e as { response?: { data?: { errors?: Record<string, string[]> } } })?.response?.data?.errors
  if (!errors) return null
  return Object.values(errors)[0]?.[0] ?? null
}
