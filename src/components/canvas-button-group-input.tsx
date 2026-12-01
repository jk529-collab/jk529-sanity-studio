'use client';

import type { CSSProperties } from 'react';
import { PatchEvent, set, type ObjectInputProps } from 'sanity';

function newButton() {
  return {
    _type: 'canvasButton',
    _key: `btn${Math.random().toString(36).slice(2, 10)}`,
    label: [
      {
        _type: 'block',
        _key: `b${Math.random().toString(36).slice(2, 8)}`,
        style: 'normal',
        markDefs: [],
        children: [
          {
            _type: 'span',
            _key: `s${Math.random().toString(36).slice(2, 8)}`,
            text: '新按鈕',
            marks: [],
          },
        ],
      },
    ],
    href: '/',
    variant: 'solid',
  };
}

const addBtn: CSSProperties = {
  margin: '0 0 12px',
  padding: '8px 12px',
  borderRadius: 6,
  border: '1px dashed var(--card-border-color, #555)',
  background: 'transparent',
  color: 'inherit',
  fontWeight: 600,
  cursor: 'pointer',
};

/** Button group: explicit ＋新增按鈕; each label uses master PT + swatch colors. */
export function CanvasButtonGroupInput(props: ObjectInputProps) {
  const buttons = Array.isArray(props.value?.buttons) ? [...(props.value.buttons as object[])] : [];

  return (
    <div data-bfy-button-group>
      <p style={{ margin: '0 0 8px', fontSize: 12, opacity: 0.75, lineHeight: 1.5 }}>
        顏色只用選色卡。按「＋新增按鈕」加選項；點進每顆按鈕的文字，用工具列改顏色／寬度／行高／區塊背景。
      </p>
      <button
        type="button"
        style={addBtn}
        onClick={() => {
          props.onChange(PatchEvent.from(set([...buttons, newButton()], ['buttons'])));
        }}
      >
        ＋新增按鈕
      </button>
      {props.renderDefault(props)}
    </div>
  );
}
