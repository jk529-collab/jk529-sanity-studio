'use client';

import { useCallback } from 'react';
import { set, type ObjectInputProps } from 'sanity';

function newColumn() {
  return {
    _type: 'canvasColumn',
    _key: `${Math.random().toString(36).slice(2, 10)}${Math.random().toString(36).slice(2, 6)}`,
    content: [],
  };
}

export function CanvasColumnsInput(props: ObjectInputProps) {
  const count = Math.min(6, Math.max(1, Number(props.value?.columnCount) || 1));

  const onCountChange = useCallback(
    (raw: string) => {
      const next = Math.min(6, Math.max(1, Number.parseInt(raw, 10) || 1));
      const current = Array.isArray(props.value?.columns) ? [...(props.value.columns as object[])] : [];
      while (current.length < next) current.push(newColumn());
      if (current.length > next) current.length = next;
      props.onChange([set(next, ['columnCount']), set(current, ['columns'])]);
    },
    [props],
  );

  return (
    <div style={{ display: 'grid', gap: 14 }}>
      <label style={{ display: 'grid', gap: 6, maxWidth: 220 }}>
        <span style={{ fontWeight: 600 }}>幾欄</span>
        <input
          type="number"
          min={1}
          max={6}
          value={count}
          onChange={(event) => onCountChange(event.target.value)}
          style={{
            height: 36,
            padding: '0 10px',
            borderRadius: 6,
            border: '1px solid var(--card-border-color, #ccc)',
            background: 'transparent',
            color: 'inherit',
          }}
        />
        <span style={{ opacity: 0.72, fontSize: 12 }}>預設 1 欄，最多 6。每欄內可 + 全部功能。</span>
      </label>
      {props.renderDefault(props)}
    </div>
  );
}
