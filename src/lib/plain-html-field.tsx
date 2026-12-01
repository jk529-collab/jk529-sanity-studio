'use client';

import { defineField, type FieldDefinition, type StringInputProps } from 'sanity';
import { PlainHtmlInput, type PlainHtmlInputProps } from '../components/plain-html-input';

type PlainHtmlFieldOpts = {
  name: string;
  title: string;
  rows?: number;
  description?: string;
  defaultHtml?: boolean;
};

function PlainHtmlInputField(props: StringInputProps & { defaultHtml?: boolean; minRows?: number }) {
  const { defaultHtml, minRows, ...rest } = props;
  return (
    <PlainHtmlInput
      {...(rest as PlainHtmlInputProps)}
      defaultHtml={defaultHtml}
      minRows={minRows}
    />
  );
}

/** Studio 文案：可切換純文本／HTML 並預覽 */
export function plainHtmlField(opts: PlainHtmlFieldOpts): FieldDefinition {
  const { name, title, rows = 6, description, defaultHtml } = opts;
  const minRows = Math.max(rows, defaultHtml ? 12 : 6);

  function Input(props: StringInputProps) {
    return <PlainHtmlInputField {...props} defaultHtml={defaultHtml} minRows={minRows} />;
  }

  return defineField({
    name,
    title,
    type: 'text',
    description,
    components: {
      input: Input,
    },
  });
}
