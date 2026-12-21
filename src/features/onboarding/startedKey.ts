// Sem imports: os testes de ponta a ponta (no Node) usam a mesma chave.
/** A marca, no aparelho, de que esta conta já passou pelo primeiro uso. */
export const startedKey = (userId: string) => `comecou:${userId}`
