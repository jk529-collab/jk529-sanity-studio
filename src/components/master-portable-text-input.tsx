'use client';

import { useCallback, type CSSProperties } from 'react';
import {
  PatchEvent,
  set,
  setIfMissing,
  unset,
  useFormCallbacks,
  useFormValue,
  type ArrayOfObjectsInputProps,
  type Path,
} from 'sanity';
import {
  BRAND_COLOR_SWATCHES,
  LINE_HEIGHT_OPTIONS,
  MAX_WIDTH_OPTIONS,
  colorHex,
  hexToColorValue,
  isLineHeightToken,
  isMaxWidthToken,
} from '../lib/text-appearance';

type AppearanceValue = {
  _type?: string;
  backgroundColor?: unknown;
  maxWidth?: unknown;
  lineHeight?: unknown;
};

const bar: CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  gap: 8,
  margin: '0 0 10px',
  padding: '8px 10px',
  borderRadius: 8,
  border: '1px solid var(--card-border-color, #333)',
  background: 'var(--card-muted-bg-color, rgb(255 255 255 / 4%))',
};

const label: CSSProperties = {
  fontSize: 11,
  fontWeight: 700,
  letterSpacing: '0.04em',
  opacity: 0.72,
  marginRight: 2,
};

const selectStyle: CSSProperties = {
  height: 30,
  maxWidth: 160,
  padding: '0 8px',
  borderRadius: 4,
  border: '1px solid var(--card-border-color, #444)',
  background: 'var(--card-bg-color, #111)',
  color: 'inherit',
  fontSize: 12,
};

const swatch: CSSProperties = {
  width: 22,
  height: 22,
  borderRadius: 4,
  border: '1px solid rgb(255 255 255 / 22%)',
  cursor: 'pointer',
  padding: 0,
};

/** Resolve sibling / group `appearance` path for this copy field. */
export function appearancePathForCopyField(path: Path): Path {
  const last = path[path.length - 1];
  const prev = path[path.length - 2];
  if (
    last === 'label' &&
    prev &&
    typeof prev === 'object' &&
    !Array.isArray(prev) &&
    '_key' in prev
  ) {
    return [...path.slice(0, -3), 'appearance'];
  }
  return [...path.slice(0, -1), 'appearance'];
}

/**
 * Portable Text + layout strip on the same editor chrome:
 * 容器最大寬度 / 文字行高 / 區塊背景色（選色卡）.
 */
export function MasterPortableTextInput(props: ArrayOfObjectsInputProps) {
  const { onChange: formOnChange } = useFormCallbacks();
  const appearancePath = appearancePathForCopyField(props.path);
  const appearance = (useFormValue(appearancePath) as AppearanceValue | undefined) ?? {};
  const maxWidth = isMaxWidthToken(appearance.maxWidth) ? appearance.maxWidth : '';
  const lineHeight = isLineHeightToken(appearance.lineHeight) ? appearance.lineHeight : '';
  const bg = colorHex(appearance.backgroundColor) ?? '';

  const patchAppearance = useCallback(
    (...patches: Array<ReturnType<typeof set> | ReturnType<typeof unset>>) => {
      formOnChange(
        PatchEvent.from([
          setIfMissing({ _type: 'blockAppearance' }, appearancePath),
          ...patches,
        ]),
      );
    },
    [appearancePath, formOnChange],
  );

  return (
    <div data-bfy-master-pt>
      <div style={bar} aria-label="區塊排版">
        <span style={label}>寬度</span>
        <select
          aria-label="容器最大寬度"
          value={maxWidth}
          onChange={(event) => {
            const next = event.target.value;
            patchAppearance(
              next ? set(next, [...appearancePath, 'maxWidth']) : unset([...appearancePath, 'maxWidth']),
            );
          }}
          style={selectStyle}
        >
          <option value="">預設</option>
          {MAX_WIDTH_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.title}
            </option>
          ))}
        </select>

        <span style={label}>行高</span>
        <select
          aria-label="文字行高"
          value={lineHeight}
          onChange={(event) => {
            const next = event.target.value;
            patchAppearance(
              next
                ? set(next, [...appearancePath, 'lineHeight'])
                : unset([...appearancePath, 'lineHeight']),
            );
          }}
          style={selectStyle}
        >
          <option value="">預設</option>
          {LINE_HEIGHT_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.title}
            </option>
          ))}
        </select>

        <span style={label}>區塊背景</span>
        <button
          type="button"
          title="清除背景"
          aria-label="清除區塊背景"
          onClick={() => patchAppearance(unset([...appearancePath, 'backgroundColor']))}
          style={{
            ...swatch,
            background:
              'linear-gradient(to top right, transparent calc(50% - 1px), #ef4444 calc(50% - 1px), #ef4444 calc(50% + 1px), transparent calc(50% + 1px)), #fff',
          }}
        />
        {BRAND_COLOR_SWATCHES.map((hex) => (
          <button
            key={hex}
            type="button"
            title={hex}
            aria-label={`背景 ${hex}`}
            onClick={() =>
              patchAppearance(set(hexToColorValue(hex), [...appearancePath, 'backgroundColor']))
            }
            style={{
              ...swatch,
              background: hex,
              outline: bg.toLowerCase() === hex.toLowerCase() ? '2px solid #fff' : undefined,
              boxShadow: hex.toLowerCase() === '#ffffff' ? 'inset 0 0 0 1px #999' : undefined,
            }}
          />
        ))}
      </div>
      {props.renderDefault(props)}
    </div>
  );
}
