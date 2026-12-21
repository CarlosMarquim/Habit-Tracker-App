import { Button } from '../../ui/Button'

/**
 * Semana guardada sem nenhum bloco, embora exista rotina. A cópia pode ter parado no meio, então a pessoa
 * decide: a rotina não volta sozinha para uma semana que foi esvaziada de propósito. Sem
 * `onRefill` (semana passada, só leitura), só avisa.
 */
export function EmptyWeekNotice({ onRefill }: { onRefill?: () => void }) {
  return (
    <>
      <p role="status" className="m-0 px-0.5 text-subhead text-label-2">Esta semana está sem nenhum bloco.</p>
      {onRefill ? <Button variant="secondary" fullWidth onClick={onRefill}>Trazer os blocos da rotina base</Button> : null}
    </>
  )
}
