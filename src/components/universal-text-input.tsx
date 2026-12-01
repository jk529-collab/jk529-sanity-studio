import type { ObjectInputProps } from 'sanity';

/**
 * Page Canvas 的日常文字入口。
 * 不把 editorMode、HTML、CSS 或舊版欄位暴露給新建的 Text item。
 * 舊資料仍由 legacy schema 使用原本的 TraditionalEditorInput 編輯。
 */
export function UniversalTextInput(props: ObjectInputProps) {
  const members = props.members.filter((member) => {
    if (member.kind !== 'field') return false;
    return member.name === 'content' || member.name === 'appearance';
  });

  return (
    <div data-bfy-universal-text-input>
      <p
        style={{
          margin: '0 0 12px',
          padding: '10px 12px',
          borderRadius: 8,
          background: 'var(--sanity-color-base-bg, #f5f5f5)',
          color: 'var(--sanity-color-base-text-muted, #64748b)',
          fontSize: 13,
          lineHeight: 1.55,
        }}
      >
        這是一個通用文字編輯器。請在同一個內容框內自行選擇段落、標題 1–5、引言或清單；系統只提供結構提醒，不會替你綁定標題層級。
      </p>
      {props.renderDefault({ ...props, members })}
    </div>
  );
}
