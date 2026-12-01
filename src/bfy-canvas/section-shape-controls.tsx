import {SHAPE_FIELD_LABELS} from '../lib/shape-block'

/** 群組「色塊與定位」：右側面板（區塊分頁），patch shape 物件 */
export function SectionShapeControls({
  block,
  onPatch,
}: {
  block: Record<string, unknown>
  onPatch: (changes: Record<string, unknown>) => void
}) {
  const L = SHAPE_FIELD_LABELS
  const raw = ((block as {shape?: unknown}).shape || {}) as Record<string, unknown>
  const set = (key: string, value: unknown) => {
    const next: Record<string, unknown> = {...raw, [key]: value}
    if (value === '' || value === undefined || value === null) delete next[key]
    onPatch({shape: next})
  }
  const free = String(raw.position || 'flow') === 'free'
  const lengthInput = (key: 'top' | 'right' | 'bottom' | 'left' | 'width' | 'height') => (
    <label key={key} className="column-ratio-row">
      <span>{L[key]}</span>
      <input
        className="floating-panel-input"
        type="text"
        placeholder={L.lengthHint}
        defaultValue={String(raw[key] ?? '')}
        data-testid={`section-shape-${key}`}
        onBlur={(event) => set(key, event.currentTarget.value.trim())}
      />
    </label>
  )
  return (
    <div className="editor-group" data-testid="section-shape-controls">
      <div className="group-label">{L.shape}</div>
      <label className="column-ratio-row">
        <span>{L.position}</span>
        <select
          className="floating-panel-input"
          value={free ? 'free' : 'flow'}
          data-testid="section-shape-position"
          onChange={(event) => set('position', event.currentTarget.value)}
        >
          <option value="flow">{L.flow}</option>
          <option value="free">{L.free}</option>
        </select>
      </label>
      {free ? (['top', 'right', 'bottom', 'left'] as const).map(lengthInput) : null}
      {lengthInput('width')}
      {lengthInput('height')}
      <label className="column-ratio-row">
        <span>{L.zIndex}</span>
        <input
          className="floating-panel-input"
          type="number"
          defaultValue={raw.zIndex == null ? '' : String(raw.zIndex)}
          data-testid="section-shape-zindex"
          onBlur={(event) => set('zIndex', event.currentTarget.value === '' ? undefined : Number(event.currentTarget.value))}
        />
      </label>
      <label className="column-ratio-row">
        <span>{L.rotate}</span>
        <input
          className="floating-panel-input"
          type="number"
          defaultValue={raw.rotate == null ? '' : String(raw.rotate)}
          data-testid="section-shape-rotate"
          onBlur={(event) => set('rotate', event.currentTarget.value === '' ? undefined : Number(event.currentTarget.value))}
        />
      </label>
      <label className="column-ratio-row">
        <input
          type="checkbox"
          checked={raw.centerContent === true}
          data-testid="section-shape-center"
          onChange={(event) => set('centerContent', event.currentTarget.checked || undefined)}
        />
        <span>{L.centerContent}</span>
      </label>
    </div>
  )
}
