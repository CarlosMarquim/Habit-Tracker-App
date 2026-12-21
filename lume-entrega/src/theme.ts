// Ajustes > Tema. "auto" remove o data-theme e deixa o sistema mandar.
export type Theme = 'dark' | 'light' | 'auto';
const BG = { dark: '#000000', light: '#F2F2F7' } as const;

export function applyTheme(theme: Theme) {
  const root = document.documentElement;
  if (theme === 'auto') delete root.dataset.theme;
  else root.dataset.theme = theme;
  // a cor da barra de status acompanha a escolha manual
  document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach((m) => {
    const system = m.media.includes('light') ? 'light' : 'dark';
    m.content = BG[theme === 'auto' ? system : theme];
  });
  localStorage.setItem('lume-theme', theme);
}
