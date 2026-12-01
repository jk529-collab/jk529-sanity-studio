import {describe, expect, it} from 'vitest'
import {schemaTypes} from '../src/schemaTypes'
import {buyforyousBlockSubtitle} from '../src/buyforyous/buyforyousCanvasBlocks'

describe('JK529 Studio schema', () => {
  it('contains editorial and commerce document types', () => {
    const names = schemaTypes.map((schema) => schema.name)
    expect(names).toEqual(
      expect.arrayContaining(['siteSettings', 'commerceSettings', 'sitePage', 'article', 'product']),
    )
  })

  it('contains structured page sections including lifeProposal', () => {
    const names = schemaTypes.map((schema) => schema.name)
    expect(names).toEqual(
      expect.arrayContaining([
        'heroSection',
        'textBlock',
        'designBlock',
        'richTextSection',
        'imageSection',
        'videoSection',
        'callToActionSection',
        'productCalloutSection',
        'beforeAfterSection',
        'pricingPlansSection',
        'quoteFormSection',
        'caseStudyCalloutSection',
        'testimonialSection',
        'lineCtaSection',
        'faqSection',
        'lifeProposal',
      ]),
    )

    const sitePage = schemaTypes.find((schema) => schema.name === 'sitePage') as any
    const sections = sitePage.fields.find((field: any) => field.name === 'sections')
    const sectionTypes = sections.of.map((member: any) => member.type)
    expect(sectionTypes).toEqual(
      expect.arrayContaining(['heroSection', 'textBlock', 'designBlock', 'lifeProposal', 'callToActionSection']),
    )
  })

  it('defines textBlock structure dropdown without separate H1-H6 insert types', () => {
    const text = schemaTypes.find((schema) => schema.name === 'textBlock') as any
    expect(text.fields.map((field: any) => field.name)).toEqual(
      expect.arrayContaining(['textStructure', 'text', 'displayStyle', 'elementStyles']),
    )
    const structure = text.fields.find((field: any) => field.name === 'textStructure')
    const values = structure.options.list.map((item: any) => item.value)
    expect(values).toEqual(['paragraph', 'blockquote', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6'])
    expect(schemaTypes.map((schema) => schema.name)).not.toContain('headingH1')
  })

  it('defines designBlock catalog kinds', () => {
    const design = schemaTypes.find((schema) => schema.name === 'designBlock') as any
    const kind = design.fields.find((field: any) => field.name === 'designKind')
    const values = kind.options.list.map((item: any) => item.value)
    expect(values).toEqual(
      expect.arrayContaining([
        'accordion',
        'buttonGroup',
        'multiColumn',
        'row',
        'column',
        'gridDisplay',
        'separator',
        'tabs',
        'toc',
        'gridLayout',
      ]),
    )
  })

  it('defines lifeProposal cards for circular canvas', () => {
    const life = schemaTypes.find((schema) => schema.name === 'lifeProposal') as any
    expect(life.fields.map((field: any) => field.name)).toEqual(
      expect.arrayContaining(['heading', 'intro', 'cards', 'displayStyle', 'elementStyles']),
    )
    const cards = life.fields.find((field: any) => field.name === 'cards')
    const cardFields = cards.of[0].fields.map((field: any) => field.name)
    expect(cardFields).toEqual(
      expect.arrayContaining(['title', 'tag', 'description', 'image', 'actionLabel', 'actionUrl']),
    )
  })

  it('provides reusable visual style fields for canvas styling', () => {
    const names = schemaTypes.map((schema) => schema.name)
    expect(names).toEqual(expect.arrayContaining(['blockDisplayStyle', 'advancedMarkup', 'elementStyleEntry']))
    const displayStyle = schemaTypes.find((schema) => schema.name === 'blockDisplayStyle') as any
    expect(displayStyle.fields.map((field: any) => field.name)).toEqual(
      expect.arrayContaining([
        'textAlign',
        'backgroundColor',
        'padding',
        'borderRadius',
        'fontSize',
        'fontWeight',
        'lineHeight',
        'letterSpacing',
      ]),
    )
    const hero = schemaTypes.find((schema) => schema.name === 'heroSection') as any
    expect(hero.fields.map((field: any) => field.name)).toEqual(
      expect.arrayContaining(['heading', 'summary', 'image', 'ctaLabel', 'ctaUrl', 'displayStyle', 'elementStyles']),
    )
    const rich = schemaTypes.find((schema) => schema.name === 'richTextSection') as any
    expect(rich.fields.map((field: any) => field.name)).toEqual(
      expect.arrayContaining(['heading', 'intro', 'image', 'body', 'elementStyles']),
    )
  })

  it('rejects dangerous markup and CSS in advanced editor fields', () => {
    const markup = schemaTypes.find((schema) => schema.name === 'advancedMarkup') as any
    const createRule = () => ({custom: (validator: any) => ({validator})})
    const htmlValidator = markup.fields.find((field: any) => field.name === 'html').validation(createRule()).validator
    const cssValidator = markup.fields.find((field: any) => field.name === 'css').validation(createRule()).validator
    expect(htmlValidator('<script>alert(1)</script>')).toContain('不允許')
    expect(htmlValidator('<a onclick="alert(1)">連結</a>')).toContain('不允許')
    expect(cssValidator('@import url(https://example.com/style.css);')).toContain('不允許')
    expect(cssValidator('position: fixed;')).toContain('不允許')
    expect(htmlValidator('<section><h2>安全內容</h2></section>')).toBe(true)
  })

  it('includes BUYFORYOUS ported schemas in sitePage sections', () => {
    const names = schemaTypes.map((schema) => schema.name)
    expect(names).toEqual(
      expect.arrayContaining([
        'lifeDecisionGuide',
        'lifeStories',
        'sectionFeatureGrid',
        'canvasTagGroup',
        'canvasProofCards',
        'sectionBlock',
      ]),
    )
    const sitePage = schemaTypes.find((schema) => schema.name === 'sitePage') as any
    const sections = sitePage.fields.find((field: any) => field.name === 'sections')
    const sectionTypes = sections.of.map((member: any) => member.type)
    expect(sectionTypes).toEqual(
      expect.arrayContaining(['canvasTagGroup', 'canvasProofCards', 'sectionBlock', 'lifeDecisionGuide']),
    )
  })

  it('builds BUYFORYOUS block subtitles for canvas labels', () => {
    expect(
      buyforyousBlockSubtitle('lifeDecisionGuide', {
        _key: 'a',
        _type: 'lifeDecisionGuide',
        guideScenes: [{_key: 's1'}],
        guideBranches: [{_key: 'b1'}, {_key: 'b2'}],
      }),
    ).toBe('1 場景 · 2 分支')
  })
})
