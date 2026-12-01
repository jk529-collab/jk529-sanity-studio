import {useEffect, useRef, useState} from 'react'
import {LINE_ICONS, LINE_ICON_EMOJI, lineIconLabel, lineIconSvg, resolveLineIcon} from '../lib/line-icons'

/**
 * 畫布上的「線條圖示」選擇器（五大生活提案卡）。
 * 按鈕顯示目前圖示；點開是圖示格，選了就寫回該卡的 lineIcon。
 * 選「Emoji」時改用舊的 icon 文字欄（由呼叫端顯示可編輯的 Emoji）。
 */
export function LineIconPicker({
  value,
  proposalId,
  emoji,
  onChange,
}: {
  value?: string
  proposalId?: string
  emoji?: string
  onChange: (next: string) => void
}) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const current = resolveLineIcon(value, proposalId)
  const isEmoji = value === LINE_ICON_EMOJI

  useEffect(() => {
    if (!open) return
    const onDown = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false)
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const title = current ? `線條圖示：${lineIconLabel(current)}（點此更換）` : '目前顯示 Emoji（點此改用線條圖示）'

  return (
    <div
      ref={rootRef}
      className="line-icon-picker"
      data-line-icon-picker
      onPointerDown={(event) => event.stopPropagation()}
      onClick={(event) => event.stopPropagation()}
    >
      <button
        type="button"
        className="line-icon-picker__button"
        aria-haspopup="listbox"
        aria-expanded={open}
        title={title}
        aria-label={title}
        onClick={() => setOpen((v) => !v)}
      >
        {current ? (
          <span className="line-icon-picker__svg" dangerouslySetInnerHTML={{__html: lineIconSvg(current)}} />
        ) : (
          <span className="line-icon-picker__emoji">{emoji || '🍃'}</span>
        )}
        <span className="line-icon-picker__caret" aria-hidden="true">▾</span>
      </button>
      {open ? (
        <div className="line-icon-picker__panel" role="listbox" aria-label="選擇線條圖示">
          <p className="line-icon-picker__title">選擇線條圖示</p>
          <div className="line-icon-picker__grid">
            {LINE_ICONS.map((icon) => (
              <button
                key={icon.key}
                type="button"
                role="option"
                aria-selected={current === icon.key}
                className={`line-icon-picker__option${current === icon.key ? ' is-current' : ''}`}
                title={icon.label}
                onClick={() => {
                  onChange(icon.key)
                  setOpen(false)
                }}
              >
                <span className="line-icon-picker__svg" dangerouslySetInnerHTML={{__html: lineIconSvg(icon.key)}} />
                <span className="line-icon-picker__label">{icon.label}</span>
              </button>
            ))}
          </div>
          <button
            type="button"
            role="option"
            aria-selected={isEmoji}
            className={`line-icon-picker__emoji-option${isEmoji ? ' is-current' : ''}`}
            onClick={() => {
              onChange(LINE_ICON_EMOJI)
              setOpen(false)
            }}
          >
            不用線條圖示（改顯示 Emoji {emoji || '🍃'}）
          </button>
        </div>
      ) : null}
    </div>
  )
}
