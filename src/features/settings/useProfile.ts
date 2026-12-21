import { useMutationState, useQuery, useQueryClient, type QueryClient, type UseQueryResult } from '@tanstack/react-query'
import { useOptimistic } from '../../app/useOptimistic'
import { updateProfile } from '../../data/profile'
import { profileQuery } from '../../data/queries'
import type { Profile, Theme } from '../../data/records'
import { supabase } from '../../data/supabase'

/** Nome e tema usam o mesmo escopo: saem em ordem. */
const SCOPE = 'profile'
const KEY = ['profile']

interface ProfileWrite {
  /** De quem é a mudança: ela nunca mexe no perfil de quem entrou depois. */
  id: string
  /** Só o que mudou. */
  patch: Partial<Pick<Profile, 'name' | 'theme'>>
}

const cached = (queryClient: QueryClient) => queryClient.getQueryData<Profile>(KEY)

function apply(queryClient: QueryClient, { id, patch }: ProfileWrite) {
  queryClient.setQueryData<Profile>(KEY, (profile) => (profile?.id === id ? { ...profile, ...patch } : profile))
}

/** O perfil como a pessoa o deixou: uma leitura que chega antes de a gravação terminar não desfaz a escolha. */
export function useCurrentProfile(): { query: UseQueryResult<Profile>; profile: Profile | undefined } {
  const query = useQuery(profileQuery(supabase))
  const pending = useMutationState({
    filters: { mutationKey: [SCOPE], exact: true, status: 'pending' },
    select: (mutation) => mutation.state.variables as ProfileWrite | undefined,
  })
  const profile =
    query.data && pending.reduce<Profile>((current, write) => (write?.id === current.id ? { ...current, ...write.patch } : current), query.data)
  return { query, profile }
}

export function useProfile(): {
  query: UseQueryResult<Profile>
  profile: Profile | undefined
  /** Sem os espaços das pontas; vazio grava `null`. */
  setName(name: string): void
  setTheme(theme: Theme): void
} {
  const queryClient = useQueryClient()
  const { query, profile } = useCurrentProfile()
  const { run } = useOptimistic<ProfileWrite>({
    scope: SCOPE,
    mutate: async (write) => {
      await updateProfile(supabase, write.patch)
      // Uma leitura feita durante a gravação pode ter trazido o valor antigo.
      if (cached(queryClient)?.id !== write.id) return
      void queryClient.cancelQueries({ queryKey: KEY })
      apply(queryClient, write)
    },
    apply,
    keys: [KEY],
  })

  function change(patch: ProfileWrite['patch']) {
    // Depois de sair da conta o cache está vazio, ou já é de outra pessoa.
    if (!profile || cached(queryClient)?.id !== profile.id) return
    const changed = (Object.keys(patch) as (keyof typeof patch)[]).some((key) => patch[key] !== profile[key])
    if (changed) run({ id: profile.id, patch })
  }

  return {
    query,
    profile,
    setName: (name) => change({ name: name.trim() || null }),
    setTheme: (theme) => change({ theme }),
  }
}
