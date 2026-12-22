export type Platform = 'iphone' | 'android' | 'desktop'

/** Em que aparelho o app está aberto. O iPad novo se apresenta como Mac, mas tem toque. */
export function platform(nav: Navigator = navigator, _media: typeof matchMedia = matchMedia): Platform {
  if (/iPhone|iPad|iPod/.test(nav.userAgent) || (nav.platform === 'MacIntel' && nav.maxTouchPoints > 1)) return 'iphone'
  if (/Android/.test(nav.userAgent)) return 'android'
  return 'desktop'
}

/** O app já foi aberto pelo ícone da tela de início (instalado), não pelo navegador. */
export function isInstalled(nav: Navigator = navigator, media: typeof matchMedia = matchMedia): boolean {
  return media('(display-mode: standalone)').matches || (nav as Navigator & { standalone?: boolean }).standalone === true
}
