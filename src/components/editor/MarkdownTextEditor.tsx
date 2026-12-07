import {Fragment, useMemo, useRef, useState, type CSSProperties} from 'react';

import {useMarkdownI18n} from '@/i18n/useMarkdownI18n';
import {tokenizeMarkdownLine, type MarkdownLineKind} from '@/lib/markdown-highlight';
import {cn} from '@/ui/cn';

const LINE_KIND_CLASSES: Record<MarkdownLineKind, string> = {
  heading: 'font-bold text-foreground',
  marker: 'text-primary',
  code: 'text-green-700 dark:text-green-400',
  codeFence: 'text-muted-foreground',
  quote: 'text-muted-foreground italic',
  plain: 'text-foreground',
};

export interface MarkdownTextEditorProps {
  value?: string;
  onChange?: (value: string) => void;
  readOnly?: boolean;
}

/**
 * 미리보기 없는 순수 Markdown 텍스트 편집 모드.
 * 투명 textarea 아래에 같은 메트릭의 하이라이트 레이어를 겹쳐
 * 외부 에디터 의존성 없이 syntax highlight 를 제공한다.
 *
 * 왼쪽 gutter 의 라인 번호와 현재 커서 라인 강조는 CSS grid 의 한 행에
 * `[번호][내용]` 을 함께 배치해 정렬한다. 내용이 wrap 되어 높이가 커져도
 * 번호 셀이 같은 행 높이를 따라가므로 측정 없이 정렬이 유지된다. gutter 폭은
 * CSS 변수로 textarea 의 padding-left 와 공유해 텍스트 시작점과 wrap 폭을 맞춘다.
 */
export default function MarkdownTextEditor({
  value = '',
  onChange,
  readOnly = false,
}: MarkdownTextEditorProps) {
  const {t} = useMarkdownI18n();
  const overlayRef = useRef<HTMLPreElement>(null);
  const [caretLine, setCaretLine] = useState(0);

  const handleScroll = (target: HTMLTextAreaElement) => {
    if (overlayRef.current) {
      overlayRef.current.scrollTop = target.scrollTop;
      overlayRef.current.scrollLeft = target.scrollLeft;
    }
  };

  const updateCaretLine = (target: HTMLTextAreaElement) => {
    const caret = target.selectionStart ?? 0;
    setCaretLine(target.value.slice(0, caret).split('\n').length - 1);
  };

  // 라인별 토큰을 미리 계산한다 (코드 펜스 내부 여부는 누적 상태라 reduce 사용)
  const highlightedLines = useMemo(
    () =>
      value.split('\n').reduce<{
        rows: ReturnType<typeof tokenizeMarkdownLine>[];
        inFence: boolean;
      }>(
        (acc, line) => {
          const isFenceLine = /^ {0,3}(`{3,}|~{3,})/.test(line);
          acc.rows.push(tokenizeMarkdownLine(line, acc.inFence && !isFenceLine));
          if (isFenceLine) {
            acc.inFence = !acc.inFence;
          }
          return acc;
        },
        {rows: [], inFence: false}
      ).rows,
    [value]
  );

  // gutter 폭: 최대 라인 번호 자릿수 + 좌우 여백. textarea 의 padding-left 와
  // 공유해 오버레이 내용과 textarea 텍스트의 시작 x 를 정확히 일치시킨다.
  const digits = Math.max(2, String(highlightedLines.length).length);
  const gutterStyle = {
    '--wiki-gutter': `calc(${digits}ch + 1.5rem)`,
  } as CSSProperties;

  return (
    <div
      className="relative h-full w-full overflow-hidden bg-background font-mono text-sm leading-6"
      style={gutterStyle}
    >
      <pre
        ref={overlayRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 m-0 grid content-start overflow-hidden py-3"
        style={{gridTemplateColumns: 'var(--wiki-gutter) minmax(0, 1fr)'}}
      >
        {highlightedLines.map((tokens, index) => (
          <Fragment key={index}>
            <span
              className={cn(
                'select-none pr-3 text-right tabular-nums text-muted-foreground/60',
                index === caretLine && 'bg-muted text-foreground'
              )}
            >
              {index + 1}
            </span>
            <span
              className={cn(
                'whitespace-pre-wrap break-words pr-4',
                index === caretLine && 'bg-muted'
              )}
            >
              {tokens.map((token, tokenIndex) => (
                <span key={tokenIndex} className={LINE_KIND_CLASSES[token.kind]}>
                  {token.text}
                </span>
              ))}
            </span>
          </Fragment>
        ))}
      </pre>
      <textarea
        value={value}
        onChange={event => {
          onChange?.(event.target.value);
          updateCaretLine(event.currentTarget);
        }}
        onSelect={event => updateCaretLine(event.currentTarget)}
        onScroll={event => handleScroll(event.currentTarget)}
        readOnly={readOnly}
        spellCheck={false}
        placeholder={t('wikiEditor.placeholder')}
        className="relative h-full w-full resize-none whitespace-pre-wrap break-words bg-transparent py-3 pr-4 text-transparent caret-foreground outline-none placeholder:text-muted-foreground"
        style={{paddingLeft: 'var(--wiki-gutter)'}}
      />
    </div>
  );
}
