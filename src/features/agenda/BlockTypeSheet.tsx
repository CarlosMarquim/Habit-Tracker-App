import { useId, useState } from 'react'
import { useChangedFields } from '../../app/useChangedFields'
import { BlockTypeInUseError } from '../../data/agenda'
import type { BlockType } from '../../data/records'
import { newId } from '../../lib/id'
import { Button } from '../../ui/Button'
import { categoryOf } from '../../ui/categoryColors'
import { ColorSwatches, type CategoryColor } from '../../ui/ColorSwatches'
import { Icon } from '../../ui/Icon'
import { Sheet } from '../../ui/Sheet'
import { TextField } from '../../ui/TextField'
import { suggestedColor, useBlockTypes } from './useRoutine'
import { useSheetWrite } from './useSheetWrite'

const NAME_MAX = 40

/** O que a pessoa vê e muda na folha. */
interface Fields {
  name: string
  color: CategoryColor
}

export interface BlockTypeSheetProps {
  open: boolean
  /** O tipo que está sendo editado; sem ele, a folha cria um novo. */
  type: BlockType | null
  /** O tipo novo já está no banco. Não é chamado se a folha foi fechada antes disso. */
  onCreated?: (type: BlockType) => void
  onClose: () => void
}

/** Folha de criar e de editar tipo de bloco (TipoEditar, TipoEmUso). */
export function BlockTypeSheet({ open, type, onCreated, onClose }: BlockTypeSheetProps) {
  return open ? <BlockTypeForm type={type} onCreated={onCreated} onClose={onClose} /> : null
}

function BlockTypeForm({ type, onCreated, onClose }: Omit<BlockTypeSheetProps, 'open'>) {
  const formId = useId()
  const { types, saveType, removeType } = useBlockTypes()
  const { busy, run } = useSheetWrite(onClose)
  // O id nasce com a folha: tentar de novo depois de falhar grava o mesmo tipo.
  const [id] = useState(() => type?.id ?? newId())
  // A cor sugerida de um tipo novo é fixada ao abrir; ao editar, o que não foi mexido acompanha a lista.
  const [suggested] = useState(() => suggestedColor(types))
  const current = type ? (types.find((t) => t.id === id) ?? type) : undefined
  const stored: Fields = current ? { name: current.name, color: categoryOf(current.color) } : { name: '', color: suggested }
  const [touched, setTouched] = useState<Partial<Fields>>({})
  const { name, color } = { ...stored, ...touched }
  const { changes, failed } = useChangedFields<Fields>()
  const [error, setError] = useState<string | undefined>()
  const [inUse, setInUse] = useState(false)

  function submit() {
    const trimmed = name.trim()
    if (trimmed === '') {
      setError('Dê um nome ao tipo.')
      return
    }
    if (type) {
      const patch = changes(touched.name === undefined ? touched : { ...touched, name: trimmed }, stored)
      void run(
        'save',
        async () => {
          if (Object.keys(patch).length > 0) await saveType({ id, patch })
        },
        { onError: () => failed(patch) },
      )
    } else {
      const created = { id, name: trimmed, color }
      void run('save', () => saveType({ create: created }), { onSaved: () => onCreated?.(created) })
    }
  }

  return (
    <Sheet
      title={type ? 'Editar tipo' : 'Novo tipo'}
      open
      onClose={onClose}
      saveForm={type ? formId : undefined}
      saveLabel={busy === 'save' ? 'Salvando...' : 'Salvar'}
      saveDisabled={busy !== null}
    >
      <form
        id={formId}
        className="grid gap-4"
        noValidate
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
      >
        <TextField
          label="Nome"
          value={name}
          placeholder="Ex.: Leitura"
          maxLength={NAME_MAX}
          error={error}
          disabled={busy !== null}
          autoComplete="off"
          onChange={(value) => {
            setTouched((current) => ({ ...current, name: value }))
            setError(undefined)
          }}
        />
        <fieldset disabled={busy !== null} className="m-0 grid min-w-0 gap-2 border-0 p-0">
          <p className="m-0 text-footnote text-label-2">Cor</p>
          <ColorSwatches value={color} onChange={(value) => setTouched((current) => ({ ...current, color: value }))} className="grid-cols-6" />
        </fieldset>
        {type ? null : <Button type="submit" size="lg" fullWidth loading={busy === 'save'} disabled={busy !== null}>Criar tipo</Button>}
      </form>
      {type && !inUse ? (
        <Button
          variant="destructive"
          fullWidth
          loading={busy === 'remove'}
          loadingLabel="Apagando..."
          disabled={busy !== null}
          onClick={() => void run('remove', () => removeType(id), { onError: (e) => setInUse(e instanceof BlockTypeInUseError) })}
        >
          Apagar tipo
        </Button>
      ) : null}
      {inUse ? (
        <div role="status" className="flex gap-2.5 rounded-control bg-surface-2 p-3.5">
          <span className="flex-none text-label-2"><Icon name="cadeado" size={18} /></span>
          <p className="m-0 text-subhead text-label">Este tipo está em uso e não pode ser apagado. Você pode renomear ou mudar a cor.</p>
        </div>
      ) : null}
    </Sheet>
  )
}
