import { useState, type ReactNode } from 'react'
import { INSTALL_SKIPPED, readFlag, setFlag } from '../../lib/storage'
import { InstallAndroid } from './InstallAndroid'
import { InstallIphone } from './InstallIphone'
import { isInstalled, platform } from './platform'

/** No celular, aberto pelo navegador, a instalação vem antes do login (o app instalado não divide o login com o navegador). */
export function InstallGate({ children }: { children: ReactNode }) {
  // Se o aparelho não guardar a marca, ela vale até o app fechar.
  const [done, setDone] = useState(() => readFlag(INSTALL_SKIPPED))
  const where = platform()
  if (done || where === 'desktop' || isInstalled()) return children

  function skip() {
    setFlag(INSTALL_SKIPPED)
    setDone(true)
  }

  return where === 'iphone' ? (
    <InstallIphone onContinue={skip} />
  ) : (
    <InstallAndroid onInstalled={() => setDone(true)} onContinue={skip} />
  )
}
