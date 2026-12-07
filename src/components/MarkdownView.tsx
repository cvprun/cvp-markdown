import type {ComponentType, ReactNode} from 'react';

import Hint from '@/ui/Hint';
import CodeBlock from '@/components/CodeBlock';
import DiagramView from '@/components/DiagramView';
import MathView from '@/components/MathView';
import Badge from '@/components/Badge';
import {useMarkdownI18n} from '@/i18n/useMarkdownI18n';
import {wikiTitleKey} from '@/lib/links';
import {
  collectHeadings,
  isLeadingTitle,
  isSafeHref,
  parseMarkdown,
  type InlineNode,
  type ListBlock,
  type MarkdownBlock,
  type MarkdownOptions,
} from '@/lib/markdown';
import {cn} from '@/ui/cn';

/**
 * 코드펜스 lang 기반 블록 확장 렌더러.
 * 예: ```mermaid → DiagramView. 새 임베드 포맷은 blockRenderers prop 으로
 * lang → 컴포넌트를 등록하면 된다 (GitHub 의 특수 코드펜스와 같은 방식).
 */
export type WikiBlockRenderer = ComponentType<{code: string}>;

/**
 * `::name{key=value}` 디렉티브 확장 렌더러.
 * 향후 다른 기능(데이터셋, 그리드 등) 임베딩을 위한 준비 지점이다.
 */
export type WikiDirectiveRenderer = ComponentType<{
  params: Record<string, string>;
  /**
   * 이 디렉티브가 놓인 원문 줄(0-based). 렌더러가 디렉티브를 되쓸 때 쓴다.
   * 넘겨받은 markdown 기준이라, 문서 일부만 렌더하는 곳(비주얼 에디터 블록)에서는
   * 전체 문서 기준 줄 번호가 아니다.
   */
  sourceLine?: number;
}>;

const DEFAULT_BLOCK_RENDERERS: Record<string, WikiBlockRenderer> = {
  math: ({code}) => <MathView tex={code} display />,
  katex: ({code}) => <MathView tex={code} display />,
  latex: ({code}) => <MathView tex={code} display />,
  mermaid: ({code}) => <DiagramView source={code} />,
};

export interface MarkdownViewProps {
  /** 렌더링할 Markdown 원문 */
  markdown?: string;
  /** 존재하는 위키 페이지 제목(소문자) — [[링크]] 의 끊어진 링크 표시용 */
  existingTitles?: ReadonlySet<string>;
  /** [[위키링크]] 클릭 핸들러 */
  onWikiLinkClick?: (target: string) => void;
  /** 이미지 src 변환 (스토리지 상대 경로 → 인증 URL 등) */
  resolveImageSrc?: (src: string) => string;
  /** 코드펜스 lang → 커스텀 렌더러 (기본 제공: math/latex/mermaid) */
  blockRenderers?: Record<string, WikiBlockRenderer>;
  /** 블록 디렉티브 name → 커스텀 렌더러 */
  directiveRenderers?: Record<string, WikiDirectiveRenderer>;
  /** 맨 위 단계의 제목 태그에 목차 id(`collectHeadings`)를 단다. 주지 않으면 id 가 없다. */
  headingAnchors?: boolean;
  /** 첫 블록이 이 글과 같은 1단계 제목이면 그리지 않는다(읽기 화면의 제목 머리). */
  skipLeadingTitle?: string;
  /**
   * 읽을 문법(`MarkdownOptions` · `MARKDOWN_PRESETS`). 주지 않으면 모든 문법을 읽는다. `images: 'alt'` 이면
   * 그림을 불러오지 않고 대체 글자만 보인다.
   */
  options?: MarkdownOptions;
}

/** 자체 Markdown 엔진(lib/markdown) AST 를 렌더링하는 읽기 전용 뷰 */
export default function MarkdownView({
  markdown = '',
  existingTitles,
  onWikiLinkClick,
  resolveImageSrc,
  blockRenderers,
  directiveRenderers,
  headingAnchors = false,
  skipLeadingTitle,
  options,
}: MarkdownViewProps) {
  const {t} = useMarkdownI18n();
  const blocks = parseMarkdown(markdown, options);
  const headingIds = headingAnchors
    ? new Map(collectHeadings(blocks).map(heading => [heading.blockIndex, heading.id]))
    : null;
  const skipFirst =
    skipLeadingTitle !== undefined && isLeadingTitle(blocks, skipLeadingTitle);
  const extensions = {...DEFAULT_BLOCK_RENDERERS, ...blockRenderers};

  const renderInline = (nodes: InlineNode[], keyPrefix: string): ReactNode[] =>
    nodes.map((node, index) => {
      const key = `${keyPrefix}-${index}`;
      switch (node.type) {
        case 'text':
          return node.text;
        case 'strong':
          return <strong key={key}>{renderInline(node.children, key)}</strong>;
        case 'em':
          return <em key={key}>{renderInline(node.children, key)}</em>;
        case 'del':
          return <del key={key}>{renderInline(node.children, key)}</del>;
        case 'code':
          return (
            <code key={key} className="rounded bg-muted px-1 py-0.5 text-[0.9em]">
              {node.text}
            </code>
          );
        case 'link':
          // 본문은 공개 링크의 방문자도 고칠 수 있다. http(s) · mailto · 문서 안 앵커만 링크로 그리고
          // 그 밖(`javascript:` · `data:` …)은 글자로 둔다(React 의 차단에 기대지 않는다).
          if (!isSafeHref(node.href)) {
            return <span key={key}>{renderInline(node.children, key)}</span>;
          }
          return (
            <a
              key={key}
              href={node.href}
              target="_blank"
              rel="noreferrer"
              className="text-primary underline underline-offset-2 hover:opacity-80"
            >
              {renderInline(node.children, key)}
            </a>
          );
        case 'image':
          return (
            <img
              key={key}
              src={resolveImageSrc ? resolveImageSrc(node.src) : node.src}
              alt={node.alt}
              className="my-2 max-w-full rounded"
            />
          );
        case 'wikilink': {
          const missing =
            existingTitles !== undefined &&
            !existingTitles.has(wikiTitleKey(node.target));
          return (
            <Hint
              key={key}
              label={
                missing ? t('wikiView.missingPage', {title: node.target}) : node.target
              }
            >
              <button
                type="button"
                onClick={() => onWikiLinkClick?.(node.target)}
                className={
                  missing
                    ? 'text-destructive underline decoration-dashed underline-offset-2'
                    : 'text-primary underline underline-offset-2 hover:opacity-80'
                }
              >
                {node.label}
              </button>
            </Hint>
          );
        }
        case 'math':
          return <MathView key={key} tex={node.tex} />;
        case 'badge':
          return (
            <Badge
              key={key}
              label={node.label}
              message={node.message}
              color={node.color}
            />
          );
        case 'break':
          return <br key={key} />;
        default:
          return null;
      }
    });

  const renderList = (list: ListBlock, keyPrefix: string): ReactNode => {
    const Tag = list.ordered ? 'ol' : 'ul';
    return (
      <Tag
        key={keyPrefix}
        start={list.ordered && list.start !== 1 ? list.start : undefined}
        className={
          list.ordered
            ? 'my-1 list-decimal space-y-0.5 pl-6'
            : 'my-1 list-disc space-y-0.5 pl-6'
        }
      >
        {list.items.map((item, index) => {
          const key = `${keyPrefix}-${index}`;
          return (
            <li key={key} className={item.checked === null ? undefined : 'list-none'}>
              {item.checked !== null && (
                <input
                  type="checkbox"
                  checked={item.checked}
                  readOnly
                  className="-ml-5 mr-2 align-middle"
                />
              )}
              {renderInline(item.children, key)}
              {item.subList && renderList(item.subList, `${key}-sub`)}
            </li>
          );
        })}
      </Tag>
    );
  };

  const renderBlock = (
    block: MarkdownBlock,
    keyPrefix: string,
    anchorId?: string
  ): ReactNode => {
    switch (block.type) {
      case 'heading': {
        const headingClasses = {
          1: 'mb-3 mt-6 text-3xl font-bold first:mt-0',
          2: 'mb-2 mt-5 border-b pb-1 text-2xl font-semibold first:mt-0',
          3: 'mb-2 mt-4 text-xl font-semibold first:mt-0',
          4: 'mb-1 mt-3 text-lg font-semibold',
          5: 'mb-1 mt-3 text-base font-semibold',
          6: 'mb-1 mt-3 text-sm font-semibold text-muted-foreground',
        } as const;
        const HeadingTag = `h${block.level}` as const;
        return (
          <HeadingTag
            key={keyPrefix}
            id={anchorId}
            className={cn(headingClasses[block.level], anchorId && 'scroll-mt-4')}
          >
            {renderInline(block.children, keyPrefix)}
          </HeadingTag>
        );
      }
      case 'paragraph':
        return (
          <p key={keyPrefix} className="my-2 leading-relaxed">
            {renderInline(block.children, keyPrefix)}
          </p>
        );
      case 'code': {
        const Extension = extensions[block.lang];
        if (Extension) {
          return (
            <div key={keyPrefix} className="my-2">
              <Extension code={block.code} />
            </div>
          );
        }
        return <CodeBlock key={keyPrefix} code={block.code} lang={block.lang} />;
      }
      case 'math':
        return <MathView key={keyPrefix} tex={block.tex} display />;
      case 'quote':
        return (
          <blockquote
            key={keyPrefix}
            className="my-2 border-l-4 border-muted-foreground/30 pl-4 text-muted-foreground"
          >
            {block.blocks.map((child, index) =>
              renderBlock(child, `${keyPrefix}-${index}`)
            )}
          </blockquote>
        );
      case 'list':
        return renderList(block, keyPrefix);
      case 'table':
        return (
          <div key={keyPrefix} className="my-2 overflow-x-auto">
            <table className="w-auto border-collapse text-sm">
              <thead>
                <tr>
                  {block.header.map((cell, index) => (
                    <th
                      key={index}
                      className="border bg-muted/50 px-3 py-1.5 font-semibold"
                      style={{textAlign: block.align[index] ?? 'left'}}
                    >
                      {renderInline(cell, `${keyPrefix}-h-${index}`)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {block.rows.map((row, rowIndex) => (
                  <tr key={rowIndex}>
                    {row.map((cell, cellIndex) => (
                      <td
                        key={cellIndex}
                        className="border px-3 py-1.5"
                        style={{textAlign: block.align[cellIndex] ?? 'left'}}
                      >
                        {renderInline(cell, `${keyPrefix}-${rowIndex}-${cellIndex}`)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      case 'hr':
        return <hr key={keyPrefix} className="my-4" />;
      case 'directive': {
        const Renderer = directiveRenderers?.[block.name];
        if (Renderer) {
          return (
            <div key={keyPrefix} className="my-2">
              <Renderer params={block.params} sourceLine={block.sourceStart} />
            </div>
          );
        }
        return (
          <div
            key={keyPrefix}
            className="my-2 rounded border border-dashed px-3 py-2 text-sm text-muted-foreground"
          >
            {t('wikiView.unsupportedDirective', {name: block.name})}
          </div>
        );
      }
      default:
        return null;
    }
  };

  return (
    <div className="wiki-markdown text-sm text-foreground">
      {blocks.map((block, index) =>
        skipFirst && index === 0
          ? null
          : renderBlock(block, `b-${index}`, headingIds?.get(index))
      )}
    </div>
  );
}
