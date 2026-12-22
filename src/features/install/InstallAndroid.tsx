import { useState } from 'react'
import { APP_NAME } from '../../config/app'
import { AmbientLight } from '../../ui/AmbientLight'
import { Button } from '../../ui/Button'
import { Flame } from '../../ui/Flame'
import { clearInstallPrompt, installPrompt } from './installPrompt'

export function InstallAndroid({ onInstalled, onContinue }: { onInstalled: () => void; onContinue: () => void }) {
  // Depois de usar, o convite some; a tela passa a explicar o caminho pelo menu.
  const [event, setEvent] = useState(installPrompt)

  async function install() {
    if (!event) return
    clearInstallPrompt()
    setEvent(null)
    try {
      await event.prompt()
      if ((await event.userChoice).outcome === 'accepted') onInstalled()
    } catch {
      // o navegador recusou abrir o convite: fica o caminho pelo menu
    }
  }

  return (
    <main className="lm-root app-solo">
      <AmbientLight state="aceso" />
      <div className="app-solo__column flex flex-col gap-3">
        <header className="flex flex-col items-center gap-3.5 pt-10 pb-4 text-center">
          <Flame size={64} />
          <h1 className="text-large-title font-bold">{APP_NAME}</h1>
          <p className="text-callout text-label-2">Instale para abrir como app.</p>
        </header>
        <div className="h-30" aria-hidden="true" />
        {event ? (
          <Button size="lg" fullWidth onClick={() => void install()}>
            Instalar
          </Button>
        ) : (
          <p className="text-center text-callout text-label-2">No menu do navegador (⋮), toque em Instalar app.</p>
        )}
        <Button variant="ghost" fullWidth onClick={onContinue}>
          Continuar no navegador
        </Button>
      </div>
    </main>
  )
}
