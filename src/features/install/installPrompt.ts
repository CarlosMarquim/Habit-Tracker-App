/** O `beforeinstallprompt` não está na biblioteca de tipos do TypeScript. */
export interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

let saved: BeforeInstallPromptEvent | null = null
let listening = false

/** Guarda o convite de instalação do navegador para usar no botão "Instalar". Pode ser chamada mais de uma vez. */
export function listenInstallPrompt(): void {
  if (listening || typeof window === 'undefined') return
  listening = true
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault()
    saved = event as BeforeInstallPromptEvent
  })
}

export function installPrompt(): BeforeInstallPromptEvent | null {
  return saved
}

/** O convite só vale uma vez: depois de `prompt()` ele não serve mais. */
export function clearInstallPrompt(): void {
  saved = null
}
