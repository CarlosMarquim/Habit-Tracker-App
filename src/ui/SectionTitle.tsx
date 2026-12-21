export interface SectionTitleProps {
  title: string
  /** À direita: uma contagem, como "3 de 5". */
  detail?: string
}

export function SectionTitle({ title, detail }: SectionTitleProps) {
  return (
    <div className="mx-0.5 mt-3.5 -mb-0.5 flex items-baseline justify-between gap-2">
      <h2 className="text-title-3 font-bold">{title}</h2>
      {detail ? <span className="font-rounded text-footnote text-label-2 tabular-nums">{detail}</span> : null}
    </div>
  )
}
