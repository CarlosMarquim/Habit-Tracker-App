import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { APP_NAME } from './app'

describe('APP_NAME', () => {
  it('é o título do index.html', () => {
    const html = readFileSync('index.html', 'utf8')
    expect(html).toContain(`<title>${APP_NAME}</title>`)
  })

  it('é o nome do app na tela de início do iPhone', () => {
    const html = readFileSync('index.html', 'utf8')
    expect(html).toContain(`<meta name="apple-mobile-web-app-title" content="${APP_NAME}"`)
  })
})
