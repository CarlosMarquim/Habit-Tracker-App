import { useEffect } from 'react'
import { applyTheme } from '../../lib/theme'
import { useCurrentProfile } from './useProfile'

/** O tema do perfil vale em todos os aparelhos. Até ele chegar, fica a cópia deste aparelho. */
export function ThemeSync() {
  const theme = useCurrentProfile().profile?.theme
  useEffect(() => {
    if (theme !== undefined) applyTheme(theme)
  }, [theme])
  return null
}
