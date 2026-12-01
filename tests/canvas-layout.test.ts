import {describe, expect, it} from 'vitest'
import {readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'

const css = readFileSync(fileURLToPath(new URL('../src/canvas-layout.css', import.meta.url)), 'utf8')

describe('Circular canvas layout CSS', () => {
  it('defines three-panel circular workspace shell', () => {
    expect(css).toContain('.circular-workspace')
    expect(css).toContain('.circular-blocks')
    expect(css).toContain('.circular-center')
    expect(css).toContain('.floating-editor')
    expect(css).toContain('.circular-paper')
  })

  it('styles white-paper sections and selection outline', () => {
    expect(css).toContain('.circular-section')
    expect(css).toContain('.circular-section.is-selected')
    expect(css).toContain('outline: 2px solid #3b82f6')
    expect(css).toContain('border-radius: 24px')
    expect(css).toContain('max-width: none')
    expect(css).toContain('.color-picker-panel')
    expect(css).toContain('.floating-editor.is-collapsed')
    expect(css).toContain('.circular-blocks-menus')
    expect(css).toContain('.column-layout-picker')
  })

  it('includes hero banner and life proposal grid', () => {
    expect(css).toContain('.hero-block')
    expect(css).toContain('background-size: cover')
    expect(css).toContain('.life-grid-v2')
    expect(css).toContain('.life-card-v2')
  })

  it('keeps center canvas scrollable and retains editor chrome styles', () => {
    expect(css).toContain('.circular-center')
    expect(css).toContain('min-height: 0')
    expect(css).toContain('overflow-y: auto')
    expect(css).toContain('scroll-margin: 48px')
    expect(css).toContain('.is-element-selected')
    expect(css).toContain('.design-menu')
    expect(css).toContain('.palette-menu')
    expect(css).toContain('.toc-handle')
    expect(css).toContain('.text-structure-select')
  })
})
