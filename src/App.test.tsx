import { describe, expect, it } from 'vitest'

import { APP_TITLE } from './App'

describe('application shell', () => {
  it('uses the public application name', () => {
    expect(APP_TITLE).toBe('Cog SVG Editor')
  })
})