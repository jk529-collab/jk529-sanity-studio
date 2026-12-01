import type { CSSProperties } from 'react';
import type { BlockAnnotationProps } from 'sanity';
import { colorHex, FONT_SIZE_CSS, normalizeFontSizeToken } from '../lib/text-appearance';

export function TextColorAnnotation(props: BlockAnnotationProps) {
  const hex = colorHex(props.value);
  const style: CSSProperties | undefined = hex ? { color: hex } : undefined;
  return <span style={style}>{props.renderDefault(props)}</span>;
}

export function BackgroundColorAnnotation(props: BlockAnnotationProps) {
  const hex = colorHex(props.value);
  const style: CSSProperties | undefined = hex
    ? { backgroundColor: hex, borderRadius: 2, padding: '0 0.18em' }
    : undefined;
  return <span style={style}>{props.renderDefault(props)}</span>;
}

export function FontSizeAnnotation(props: BlockAnnotationProps) {
  const size =
    props.value && typeof props.value === 'object'
      ? normalizeFontSizeToken((props.value as { size?: unknown }).size)
      : null;
  const style: CSSProperties | undefined = size
    ? { fontSize: FONT_SIZE_CSS[size] }
    : undefined;
  return <span style={style}>{props.renderDefault(props)}</span>;
}
