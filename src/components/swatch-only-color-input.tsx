'use client';

import type { CSSProperties } from 'react';
import { PatchEvent, set, unset, type ObjectInputProps } from 'sanity';
import { BRAND_COLOR_SWATCHES, colorHex, hexToColorValue } from '../lib/text-appearance';

const wrap: CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  gap: 8,
  padding: '4px 0 8px',
};

const swatchBtn = (hex: string, active: boolean): CSSProperties => ({
  width: 28,
  height: 28,
  borderRadius: 4,
  background: hex,
  border: active ? '2px solid #fff' : '1px solid rgb(255 255 255 / 25%)',
  boxShadow: active ? '0 0 0 1px #111' : hex.toLowerCase() === '#ffffff' ? 'inset 0 0 0 1px #ccc' : undefined,
  cursor: 'pointer',
  padding: 0,
});

/** 選色卡 only — no wheel / RGB / HSV / alpha. */
export function SwatchOnlyColorInput(props: ObjectInputProps) {
  const current = colorHex(props.value) ?? '';

  return (
    <div data-bfy-swatch-color>
      <p style={{ margin: '0 0 8px', fontSize: 12, opacity: 0.75 }}>選色卡</p>
      <div style={wrap}>
        <button
          type="button"
          title="清除顏色"
          aria-label="清除顏色"
          onClick={() => props.onChange(PatchEvent.from(unset()))}
          style={{
            ...swatchBtn('#fff', !current),
            background:
              'linear-gradient(to top right, transparent calc(50% - 1px), #ef4444 calc(50% - 1px), #ef4444 calc(50% + 1px), transparent calc(50% + 1px)), #fff',
          }}
        />
        {BRAND_COLOR_SWATCHES.map((hex) => (
          <button
            key={hex}
            type="button"
            title={hex}
            aria-label={hex}
            onClick={() => props.onChange(PatchEvent.from(set(hexToColorValue(hex))))}
            style={swatchBtn(hex, current.toLowerCase() === hex.toLowerCase())}
          />
        ))}
      </div>
    </div>
  );
}
