import { APP_NAME } from '../../config/app'
import { AmbientLight } from '../../ui/AmbientLight'
import { Button } from '../../ui/Button'
import { Flame } from '../../ui/Flame'
import { Icon, type IconName } from '../../ui/Icon'
import { ListRow } from '../../ui/ListRow'

const STEPS: { icon: IconName; title: string; subtitle: string }[] = [
  { icon: 'compartilhar', title: '1. Compartilhar', subtitle: 'Na barra do Safari' },
  { icon: 'adicionar-tela', title: '2. Adicionar à Tela de Início', subtitle: 'Role a lista até achar' },
  { icon: 'check', title: '3. Adicionar', subtitle: 'No canto superior direito' },
]

export function InstallIphone({ onContinue }: { onContinue: () => void }) {
  return (
    <main className="lm-root app-solo">
      <AmbientLight state="aceso" />
      <div className="app-solo__column flex flex-col gap-3">
        <header className="flex flex-col items-center gap-3.5 pt-10 pb-4 text-center">
          <Flame size={64} />
          <h1 className="text-large-title font-bold">{APP_NAME}</h1>
          <p className="text-callout text-label-2">Instale para abrir como app.</p>
        </header>
        {STEPS.map((step) => (
          <ListRow key={step.title} icon={step.icon} title={step.title} subtitle={step.subtitle} />
        ))}
        <Button variant="ghost" fullWidth onClick={onContinue}>
          Continuar no navegador
        </Button>
      </div>
      {/* Desenho da barra do Safari, com o botão de compartilhar em destaque. */}
      <div
        className="fixed inset-x-3 bottom-3.5 flex h-14 items-center justify-around rounded-full bg-surface-3 text-label-3"
        aria-hidden="true"
      >
        <Icon name="voltar" size={22} />
        <Icon name="seta" size={22} />
        <span className="grid size-11 place-items-center rounded-full text-accent-text ring-2 ring-accent">
          <Icon name="compartilhar" size={22} />
        </span>
        <Icon name="livro" size={22} />
        <Icon name="habitos" size={22} />
      </div>
    </main>
  )
}
