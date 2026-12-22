const REQUIRED = ['VITE_SUPABASE_URL', 'VITE_SUPABASE_PUBLISHABLE_KEY']

/** Os nomes que faltam entre as variáveis de que o app precisa para falar com o servidor. */
export function missingEnv(env: Record<string, string | undefined>): string[] {
  return REQUIRED.filter((name) => !env[name])
}
