import { useEffect, useRef } from 'react'

/** O topo de um passo. O título recebe o foco: o botão tocado sumiu, e o leitor de tela precisa saber que mudou. */
export function StepHeader({ step, title, text }: { step: 1 | 2; title: string; text: string }) {
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => heading.current?.focus({ preventScroll: true }), [])
  return (
    <>
      <p className="m-0 text-footnote text-label-2">{`Passo ${step} de 2`}</p>
      <h1 ref={heading} tabIndex={-1} className="m-0 text-title-1 font-bold outline-none">{title}</h1>
      <p className="m-0 text-callout text-label-2">{text}</p>
    </>
  )
}
