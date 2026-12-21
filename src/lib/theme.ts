import type { Theme } from '../data/records'

const KEY = 'app-theme'
const BG = { dark: '#000000', light: '#F2F2F7' } as const

// Ajustes > Tema. "system" remove o data-theme e deixa o sistema mandar.
export function applyTheme(theme: Theme): void {
  const root = document.documentElement
  if (theme === 'system') delete root.dataset.theme
  else root.dataset.theme = theme
  // a cor da barra de status acompanha a escolha manual
  document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach((m) => {
    const system = m.media.includes('light') ? 'light' : 'dark'
    m.content = BG[theme === 'system' ? system : theme]
  })
  try {
    localStorage.setItem(KEY, theme)
  } catch {
    // sem armazenamento: o tema vale só nesta sessão
  }
}

export function storedTheme(): Theme {
  try {
    const t = localStorage.getItem(KEY)
    return t === 'dark' || t === 'light' ? t : 'system'
  } catch {
    return 'system'
  }
}
