'use client';

import { useCallback, type CSSProperties, type ReactNode } from 'react';
import { PatchEvent, set, type ObjectFieldProps, type ObjectInputProps } from 'sanity';
import {
  BRAND_COLOR_SWATCHES,
  FONT_SIZE_OPTIONS,
  LINE_HEIGHT_OPTIONS,
  MAX_WIDTH_OPTIONS,
  colorHex,
  hexToColorValue,
  isLineHeightToken,
  isMaxWidthToken,
  normalizeFontSizeToken,
} from '../lib/text-appearance';

type AppearanceValue = {
  _type?: string;
  textColor?: unknown;
  fontSize?: unknown;
  backgroundColor?: unknown;
  maxWidth?: unknown;
  lineHeight?: unknown;
};

const sectionStyle: CSSProperties = {
  borderBottom: '1px solid var(--card-border-color, #e5e7eb)',
  padding: '14px 0 16px',
};

const sectionTitleStyle: CSSProperties = {
  margin: '0 0 12px',
  fontSize: 11,
  fontWeight: 700,
  letterSpacing: '0.08em',
  textTransform: 'uppercase',
  color: 'var(--card-muted-fg-color, #6b7280)',
};

const rowStyle: CSSProperties = {
  display: 'grid',
  gridTemplateColumns: '88px minmax(0, 1fr)',
  alignItems: 'center',
  gap: 10,
  minHeight: 36,
  marginTop: 10,
};

const labelStyle: CSSProperties = {
  fontSize: 13,
  fontWeight: 500,
  color: 'var(--card-fg-color, inherit)',
};

const nativeControl: CSSProperties = {
  width: '100%',
  height: 36,
  padding: '0 10px',
  borderRadius: 4,
  border: '1px solid var(--card-border-color, #d1d5db)',
  background: 'var(--card-bg-color, #fff)',
  color: 'inherit',
  fontSize: 13,
};

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section style={sectionStyle}>
      <h3 style={sectionTitleStyle}>{title}</h3>
      {children}
    </section>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div style={rowStyle}>
      <span style={labelStyle}>{label}</span>
      <div>{children}</div>
    </div>
  );
}

function ColorControl({
  value,
  onChange,
  onClear,
}: {
  value: unknown;
  onChange: (hex: string) => void;
  onClear: () => void;
}) {
  const hex = colorHex(value) ?? '';
  return (
    <div style={{ display: 'grid', gap: 8 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <button
          type="button"
          aria-label="清除顏色"
          onClick={onClear}
          title="無顏色（沿用預設）"
          style={{
            width: 28,
            height: 28,
            borderRadius: 999,
            border: '1px solid var(--card-border-color, #d1d5db)',
            background:
              'linear-gradient(to top right, transparent calc(50% - 1px), #ef4444 calc(50% - 1px), #ef4444 calc(50% + 1px), transparent calc(50% + 1px)), #fff',
            cursor: 'pointer',
            flex: '0 0 auto',
            opacity: hex ? 0.85 : 1,
          }}
        />
        <input
          type="color"
          aria-label="選色"
          value={hex || '#1a3c34'}
          onChange={(event) => onChange(event.target.value)}
          style={{
            width: 36,
            height: 28,
            padding: 0,
            border: '1px solid var(--card-border-color, #d1d5db)',
            borderRadius: 4,
            background: 'transparent',
            cursor: 'pointer',
          }}
        />
        <input
          type="text"
          spellCheck={false}
          placeholder="#1A3C34"
          value={hex}
          onChange={(event) => {
            const next = event.target.value.trim();
            if (!next) {
              onClear();
              return;
            }
            if (/^#[0-9A-Fa-f]{3,8}$/.test(next)) onChange(next);
          }}
          style={{ ...nativeControl, height: 28, fontFamily: 'ui-monospace, monospace' }}
        />
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
        {BRAND_COLOR_SWATCHES.map((swatch) => {
          const active = hex.toLowerCase() === swatch.toLowerCase();
          return (
            <button
              key={swatch}
              type="button"
              aria-label={swatch}
              title={swatch}
              onClick={() => onChange(swatch)}
              style={{
                width: 22,
                height: 22,
                borderRadius: 999,
                background: swatch,
                border: active ? '2px solid #111' : '1px solid rgb(0 0 0 / 18%)',
                boxShadow: swatch.toLowerCase() === '#ffffff' ? 'inset 0 0 0 1px #e5e7eb' : undefined,
                cursor: 'pointer',
              }}
            />
          );
        })}
      </div>
    </div>
  );
}

function SegmentedSize({
  value,
  onChange,
}: {
  value: string;
  onChange: (next: string) => void;
}) {
  return (
    <select
      aria-label="字型大小"
      value={value}
      onChange={(event) => onChange(event.target.value)}
      style={nativeControl}
    >
      <option value="">預設</option>
      {FONT_SIZE_OPTIONS.map((option) => (
        <option key={option.value} value={option.value}>
          {option.title}
        </option>
      ))}
    </select>
  );
}

/** Gutenberg-style inspector: all typography / layout controls expanded in the right sidebar. */
export function AppearanceInspectorInput(props: ObjectInputProps<AppearanceValue>) {
  const value = (props.value ?? {}) as AppearanceValue;
  const fontSize = normalizeFontSizeToken(value.fontSize) ?? '';
  const maxWidth = isMaxWidthToken(value.maxWidth) ? value.maxWidth : '';
  const lineHeight = isLineHeightToken(value.lineHeight) ? value.lineHeight : '';

  const commit = useCallback(
    (next: AppearanceValue) => {
      props.onChange(PatchEvent.from(set({ ...next, _type: 'blockAppearance' })));
    },
    [props],
  );

  const setColor = useCallback(
    (field: 'textColor' | 'backgroundColor', hex: string) => {
      commit({ ...value, [field]: hexToColorValue(hex) });
    },
    [commit, value],
  );

  const clearColor = useCallback(
    (field: 'textColor' | 'backgroundColor') => {
      const next = { ...value };
      delete next[field];
      commit(next);
    },
    [commit, value],
  );

  return (
    <div data-bfy-gutenberg-inspector>
      <Section title="排版樣式">
        <Row label="色彩">
          <ColorControl
            value={value.textColor}
            onChange={(hex) => setColor('textColor', hex)}
            onClear={() => clearColor('textColor')}
          />
        </Row>
        <Row label="字型大小">
          <SegmentedSize
            value={fontSize}
            onChange={(next) => {
              const merged = { ...value };
              if (next) merged.fontSize = next;
              else delete merged.fontSize;
              commit(merged);
            }}
          />
        </Row>
      </Section>

      <Section title="背景">
        <Row label="色彩">
          <ColorControl
            value={value.backgroundColor}
            onChange={(hex) => setColor('backgroundColor', hex)}
            onClear={() => clearColor('backgroundColor')}
          />
        </Row>
      </Section>

      <Section title="尺寸">
        <Row label="容器寬度">
          <select
            aria-label="容器最大寬度"
            value={maxWidth}
            onChange={(event) => {
              const nextValue = event.target.value;
              const merged = { ...value };
              if (nextValue) merged.maxWidth = nextValue;
              else delete merged.maxWidth;
              commit(merged);
            }}
            style={nativeControl}
          >
            <option value="">預設</option>
            {MAX_WIDTH_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.title}
              </option>
            ))}
          </select>
        </Row>
      </Section>

      <Section title="屬性">
        <Row label="行高">
          <select
            aria-label="文字行高"
            value={lineHeight}
            onChange={(event) => {
              const nextValue = event.target.value;
              const merged = { ...value };
              if (nextValue) merged.lineHeight = nextValue;
              else delete merged.lineHeight;
              commit(merged);
            }}
            style={nativeControl}
          >
            <option value="">預設</option>
            {LINE_HEIGHT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.title}
              </option>
            ))}
          </select>
        </Row>
      </Section>
    </div>
  );
}

/** Drop Sanity’s object field chrome so inspector sections sit flush in the sidebar. */
export function BareAppearanceField(props: ObjectFieldProps) {
  return <div data-bfy-appearance-field>{props.children}</div>;
}
