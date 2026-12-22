import { useState } from 'react'
import { useNavigate } from 'react-router'
import { QueryBoundary } from '../../app/QueryBoundary'
import type { BlockType } from '../../data/records'
import { CATEGORY_OPTIONS, categoryOf } from '../../ui/categoryColors'
import { EmptyState } from '../../ui/EmptyState'
import { ListRow } from '../../ui/ListRow'
import { ScreenHeader } from '../../ui/ScreenHeader'
import { Skeleton } from '../../ui/Skeleton'
import { BlockTypeSheet } from './BlockTypeSheet'
import { useBlockTypes } from './useRoutine'
import { NeedsInternet } from '../offline/NeedsInternet'

/** Os tipos de bloco (Tipos), com o nome e a cor de cada um. */
export function BlockTypesScreen() {
  const navigate = useNavigate()
  const { query, types } = useBlockTypes()
  const [sheet, setSheet] = useState<{ type: BlockType | null } | null>(null)

  return (
    <>
      <ScreenHeader
        title="Tipos de bloco"
        eyebrow="Rotina base"
        onBack={() => void navigate('/agenda/rotina')}
        action={{ icon: 'mais', label: 'Criar tipo', onClick: () => setSheet({ type: null }) }}
      />
      <NeedsInternet text="Para editar a rotina, conecte-se à internet." />
      <QueryBoundary queries={[query]} skeleton={<Skeleton variant="lista" />}>
        {types.length === 0 ? (
          <EmptyState icon="agenda" text="Os tipos dão nome e cor aos blocos da agenda." actionLabel="Criar o primeiro tipo" onAction={() => setSheet({ type: null })} />
        ) : null}
        {types.map((type) => {
          const color = categoryOf(type.color)
          const label = CATEGORY_OPTIONS.find((c) => c.value === color)?.label.toLowerCase()
          return <ListRow key={type.id} dot={color} title={type.name} subtitle={`Cor ${label}`} chevron onClick={() => setSheet({ type })} />
        })}
      </QueryBoundary>
      <BlockTypeSheet open={sheet !== null} type={sheet?.type ?? null} onClose={() => setSheet(null)} />
    </>
  )
}
