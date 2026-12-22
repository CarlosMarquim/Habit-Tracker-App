/** O `beforeinstallprompt` não está na biblioteca de tipos do TypeScript. */
export interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

let saved: BeforeInstallPromptEvent | null = null
let listening = false
const listeners = new Set<() => void>()

function notify() {
  listeners.forEach((listener) => listener())
}

/** Avisa quando o convite chega (o navegador pode mandá-lo depois de a tela abrir) ou é usado. */
export function subscribeInstallPrompt(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** Guarda o convite de instalação do navegador para usar no botão "Instalar". Pode ser chamada mais de uma vez. */
export function listenInstallPrompt(): void {
  if (listening || typeof window === 'undefined') return
  listening = true
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault()
    saved = event as BeforeInstallPromptEvent
    notify()
  })
}

export function installPrompt(): BeforeInstallPromptEvent | null {
  return saved
}

/** O convite só vale uma vez: depois de `prompt()` ele não serve mais. */
export function clearInstallPrompt(): void {
  saved = null
  notify()
}
