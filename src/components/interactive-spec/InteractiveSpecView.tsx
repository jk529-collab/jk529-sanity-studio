import { useEffect, useRef, useState } from 'react';
import { stegaClean } from '@sanity/client/stega';
import { sanityImageUrl } from '../../lib/canvas-block-model';
import './InteractiveSpecView.css';

export type SpecOptionData = {
  _key?: string;
  label?: string;
  price?: number;
  desc?: string;
  specImage?: unknown;
  leftTitle?: string;
  leftIntroList?: unknown;
  bottomParagraph?: string;
  urlShopcar?: string;
  urlPayment?: string;
};

function asSpecs(value: unknown): SpecOptionData[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is SpecOptionData => Boolean(item) && typeof item === 'object').slice(0, 6);
}

type Props = {
  specs: SpecOptionData[] | unknown[];
  addLabel: string;
  payLabel: string;
  pricePrefix: string;
  selectedKey?: string;
  editable?: boolean;
  onSelectSpec?: (index: number, key: string) => void;
  onChangeSpec?: (index: number, patch: Partial<SpecOptionData>) => void;
  onUploadImage?: (index: number, file: File) => void;
};

function clean(value: unknown): string {
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  if (typeof value !== 'string') return '';
  return stegaClean(value);
}

function readList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.map((item) => clean(item));
}

function stop(event: { stopPropagation: () => void }) {
  event.stopPropagation();
}

function money(prefix: string, price: unknown): string {
  const amount = Number(price);
  if (!Number.isFinite(amount)) return '';
  const lead = clean(prefix);
  return lead ? `${lead} ${amount}` : String(amount);
}

export default function InteractiveSpecView({
  specs,
  addLabel,
  payLabel,
  pricePrefix,
  selectedKey = '',
  editable = false,
  onSelectSpec,
  onChangeSpec,
  onUploadImage,
}: Props) {
  const specList = asSpecs(specs);
  const [activeSpecIndex, setActiveSpecIndex] = useState(0);
  const [paying, setPaying] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const key = selectedKey.replace(/^nested:/, '');
    if (!key) return;
    const index = specList.findIndex((item) => item?._key === key);
    if (index >= 0) setActiveSpecIndex(index);
  }, [selectedKey, specList]);

  useEffect(() => {
    if (activeSpecIndex < specList.length) return;
    setActiveSpecIndex(0);
  }, [activeSpecIndex, specList.length]);

  const active = specList[activeSpecIndex] || specList[0];
  const imageUrl = active ? sanityImageUrl(active.specImage) : '';
  const leftTitle = clean(active?.leftTitle);
  const list = readList(active?.leftIntroList);
  const paragraph = clean(active?.bottomParagraph);
  const desc = clean(active?.desc);
  const priceText = money(pricePrefix, active?.price);

  const choose = (index: number, key: string) => {
    setActiveSpecIndex(index);
    onSelectSpec?.(index, key);
  };

  const patchList = (next: string[]) => {
    onChangeSpec?.(activeSpecIndex, { leftIntroList: next });
  };

  const openShop = () => {
    const url = clean(active?.urlShopcar);
    if (!url) return;
    window.location.assign(url);
  };

  const openPayment = () => {
    if (paying) return;
    const url = clean(active?.urlPayment);
    if (!url) return;
    setPaying(true);
    window.location.assign(url);
  };

  return (
    <section className="interactive-spec">
      <div className="interactive-spec__media">
        <div className="interactive-spec__shot">
          {imageUrl ? <img src={imageUrl} alt={leftTitle} /> : null}
          {editable && onUploadImage ? (
            <>
              <button
                type="button"
                className="interactive-spec__upload"
                aria-label="specImage"
                onPointerDown={stop}
                onClick={(event) => {
                  stop(event);
                  fileRef.current?.click();
                }}
              >
                +
              </button>
              <input
                ref={fileRef}
                className="interactive-spec__file"
                type="file"
                accept="image/*"
                aria-label="specImage"
                onPointerDown={stop}
                onClick={stop}
                onChange={(event) => {
                  stop(event);
                  const file = event.target.files?.[0];
                  if (file) onUploadImage(activeSpecIndex, file);
                  event.target.value = '';
                }}
              />
            </>
          ) : null}
        </div>
        {editable && onChangeSpec ? (
          <input
            className="interactive-spec__title"
            value={leftTitle}
            aria-label="leftTitle"
            onPointerDown={stop}
            onClick={stop}
            onChange={(event) => {
              stop(event);
              onChangeSpec(activeSpecIndex, { leftTitle: event.target.value });
            }}
          />
        ) : (
          <h2 className="interactive-spec__title">{leftTitle}</h2>
        )}
        <ul className="interactive-spec__list">
          {list.map((item, index) => (
            <li key={`${active?._key || 'spec'}-${index}`}>
              {editable && onChangeSpec ? (
                <span className="interactive-spec__list-row">
                  <input
                    value={item}
                    aria-label="leftIntroList"
                    onPointerDown={stop}
                    onClick={stop}
                    onChange={(event) => {
                      stop(event);
                      const next = [...list];
                      next[index] = event.target.value;
                      patchList(next);
                    }}
                  />
                  <button
                    type="button"
                    aria-label="leftIntroList"
                    onPointerDown={stop}
                    onClick={(event) => {
                      stop(event);
                      patchList(list.filter((_, itemIndex) => itemIndex !== index));
                    }}
                  >
                    −
                  </button>
                </span>
              ) : (
                item
              )}
            </li>
          ))}
        </ul>
        {editable && onChangeSpec ? (
          <button
            type="button"
            className="interactive-spec__list-add"
            aria-label="leftIntroList"
            onPointerDown={stop}
            onClick={(event) => {
              stop(event);
              patchList([...list, '']);
            }}
          >
            +
          </button>
        ) : null}
        {editable && onChangeSpec ? (
          <textarea
            className="interactive-spec__paragraph"
            value={paragraph}
            aria-label="bottomParagraph"
            rows={4}
            onPointerDown={stop}
            onClick={stop}
            onChange={(event) => {
              stop(event);
              onChangeSpec(activeSpecIndex, { bottomParagraph: event.target.value });
            }}
          />
        ) : (
          <p className="interactive-spec__paragraph">{paragraph}</p>
        )}
      </div>
      <div className="interactive-spec__buy">
        <div className="interactive-spec__options">
          {specList.map((item, index) => {
            const key = String(item._key || index);
            const selected = index === activeSpecIndex;
            const className = selected ? 'interactive-spec__option is-brick-selected' : 'interactive-spec__option';
            const pick = (event: { stopPropagation: () => void }) => {
              stop(event);
              choose(index, key);
            };
            if (editable && onChangeSpec) {
              return (
                <div key={key} className={className} onPointerDown={pick} onClick={pick}>
                  <input
                    value={clean(item.label)}
                    aria-label="label"
                    onPointerDown={pick}
                    onClick={stop}
                    onChange={(event) => {
                      stop(event);
                      onChangeSpec(index, { label: event.target.value });
                    }}
                  />
                  <input
                    value={item.price ?? ''}
                    aria-label="price"
                    inputMode="numeric"
                    onPointerDown={pick}
                    onClick={stop}
                    onChange={(event) => {
                      stop(event);
                      const next = Number(event.target.value);
                      onChangeSpec(index, { price: Number.isFinite(next) ? next : undefined });
                    }}
                  />
                </div>
              );
            }
            return (
              <button key={key} type="button" className={className} onPointerDown={pick} onClick={pick}>
                <span>{clean(item.label)}</span>
                <span>{money(pricePrefix, item.price)}</span>
              </button>
            );
          })}
        </div>
        {editable && onChangeSpec ? (
          <textarea
            className="interactive-spec__desc"
            value={desc}
            aria-label="desc"
            rows={3}
            onPointerDown={stop}
            onClick={stop}
            onChange={(event) => {
              stop(event);
              onChangeSpec(activeSpecIndex, { desc: event.target.value });
            }}
          />
        ) : (
          <p className="interactive-spec__desc">{desc}</p>
        )}
        <p className="interactive-spec__price">{priceText}</p>
        <button
          type="button"
          className="interactive-spec__cart"
          onPointerDown={stop}
          onClick={(event) => {
            stop(event);
            openShop();
          }}
        >
          {clean(addLabel)}
        </button>
        {editable && onChangeSpec ? (
          <input
            value={clean(active?.urlShopcar)}
            aria-label="urlShopcar"
            onPointerDown={stop}
            onClick={stop}
            onChange={(event) => {
              stop(event);
              onChangeSpec(activeSpecIndex, { urlShopcar: event.target.value });
            }}
          />
        ) : null}
        <button
          type="button"
          className="interactive-spec__pay"
          disabled={paying}
          onPointerDown={stop}
          onClick={(event) => {
            stop(event);
            openPayment();
          }}
        >
          {clean(payLabel)}
        </button>
        {editable && onChangeSpec ? (
          <input
            value={clean(active?.urlPayment)}
            aria-label="urlPayment"
            onPointerDown={stop}
            onClick={stop}
            onChange={(event) => {
              stop(event);
              onChangeSpec(activeSpecIndex, { urlPayment: event.target.value });
            }}
          />
        ) : null}
      </div>
    </section>
  );
}
