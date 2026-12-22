/** Para quem publica o app, não para quem usa: aponta o que faltou configurar. */
export function MissingConfig({ missing }: { missing: string[] }) {
  return (
    <div className="lm-root lm-empty">
      <p>O app está sem configuração. Faltam: {missing.join(', ')}.</p>
    </div>
  )
}
