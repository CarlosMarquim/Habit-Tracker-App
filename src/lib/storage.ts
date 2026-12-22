// localStorage que nunca lança erro (modo privado, armazenamento cheio ou bloqueado).
export function readFlag(key: string): boolean {
  try {
    return localStorage.getItem(key) === '1'
  } catch {
    return false
  }
}

export function setFlag(key: string): void {
  try {
    localStorage.setItem(key, '1')
  } catch {
    // sem armazenamento: a marca simplesmente não persiste
  }
}

export function clearFlag(key: string): void {
  try {
    localStorage.removeItem(key)
  } catch {
    // sem armazenamento: não havia marca para apagar
  }
}

/** A pessoa escolheu seguir no navegador do celular, sem instalar o app. */
export const INSTALL_SKIPPED = 'app-install-skipped'
