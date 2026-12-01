'use client';

import {useCurrentUser, type StringInputProps} from 'sanity';
import {canUseHtmlTools} from '../lib/html-tools-access';
import { PlainHtmlInput } from './plain-html-input';

/** 全文 HTML 區塊：預設 HTML 分頁 + 預覽 */
export function HtmlCodeInput(props: StringInputProps) {
  const allowed = canUseHtmlTools(useCurrentUser());
  return <PlainHtmlInput {...props} readOnly={props.readOnly || !allowed} defaultHtml minRows={16} />;
}
