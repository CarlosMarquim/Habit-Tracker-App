import { expect, it } from 'vitest'
import { isInstalled, platform } from './platform'

const fakeNav = (userAgent: string, plat: string, maxTouchPoints: number, standalone?: boolean) =>
  ({ userAgent, platform: plat, maxTouchPoints, standalone }) as unknown as Navigator
const noMedia = (() => ({ matches: false })) as unknown as typeof matchMedia
const standaloneMedia = ((query: string) => ({ matches: query === '(display-mode: standalone)' })) as unknown as typeof matchMedia

it.each([
  ['Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)', 'MacIntel', 0, 'iphone'],
  ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 'MacIntel', 5, 'iphone'], // iPad
  ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 'MacIntel', 0, 'desktop'], // Mac
  ['Mozilla/5.0 (Linux; Android 15; Pixel 9)', 'Linux armv8l', 5, 'android'],
  ['Mozilla/5.0 (Windows NT 10.0; Win64; x64)', 'Win32', 0, 'desktop'],
])('%s → %s', (ua, plat, touch, expected) => expect(platform(fakeNav(ua, plat, touch), noMedia)).toBe(expected))

it('isInstalled: modo standalone ou navigator.standalone', () => {
  expect(isInstalled(fakeNav('x', 'x', 0), noMedia)).toBe(false)
  expect(isInstalled(fakeNav('x', 'x', 0), standaloneMedia)).toBe(true)
  expect(isInstalled(fakeNav('x', 'x', 0, true), noMedia)).toBe(true)
})
