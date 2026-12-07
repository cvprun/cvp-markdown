import type {ReactNode} from 'react';

import {parseLatex, type LatexNode} from '@/lib/latex';

function renderNodes(nodes: LatexNode[], keyPrefix: string): ReactNode[] {
  return nodes.map((node, index) => renderNode(node, `${keyPrefix}-${index}`));
}

function renderNode(node: LatexNode, key: string): ReactNode {
  switch (node.type) {
    case 'text':
      return (
        <span key={key} className={node.upright ? 'not-italic' : undefined}>
          {node.text}
        </span>
      );
    case 'group':
      return <span key={key}>{renderNodes(node.children, key)}</span>;
    case 'frac':
      return (
        <span
          key={key}
          className="mx-0.5 inline-flex flex-col items-center align-middle"
        >
          <span className="border-b border-current px-1 leading-tight">
            {renderNodes(node.numerator, `${key}-n`)}
          </span>
          <span className="px-1 leading-tight">
            {renderNodes(node.denominator, `${key}-d`)}
          </span>
        </span>
      );
    case 'sqrt':
      return (
        <span key={key} className="inline-flex items-stretch align-middle">
          {node.index && (
            <sup className="mr-0.5 self-start text-[0.6em]">
              {renderNodes(node.index, `${key}-i`)}
            </sup>
          )}
          <span className="not-italic">√</span>
          <span className="border-t border-current px-0.5">
            {renderNodes(node.body, `${key}-b`)}
          </span>
        </span>
      );
    case 'script':
      return (
        <span key={key} className="inline-flex items-baseline">
          {node.base && renderNode(node.base, `${key}-base`)}
          <span className="inline-flex flex-col justify-center text-[0.65em] leading-tight">
            <sup className="block">
              {node.sup ? renderNodes(node.sup, `${key}-sup`) : '​'}
            </sup>
            <sub className="block">
              {node.sub ? renderNodes(node.sub, `${key}-sub`) : '​'}
            </sub>
          </span>
        </span>
      );
    case 'bigop':
      return (
        <span key={key} className="mx-0.5 inline-flex items-center align-middle">
          <span className="inline-flex flex-col items-center leading-none">
            <span className="text-[0.6em]">
              {node.sup ? renderNodes(node.sup, `${key}-sup`) : '​'}
            </span>
            <span className="text-[1.4em] not-italic">{node.op}</span>
            <span className="text-[0.6em]">
              {node.sub ? renderNodes(node.sub, `${key}-sub`) : '​'}
            </span>
          </span>
        </span>
      );
    default:
      return null;
  }
}

export interface MathViewProps {
  /** LaTeX 수식 소스 */
  tex?: string;
  /** true 면 블록(가운데 정렬), false 면 인라인 */
  display?: boolean;
}

/** 자체 LaTeX 서브셋 파서 기반 수식 렌더러 (lib/latex 참조) */
export default function MathView({tex = '', display = false}: MathViewProps) {
  const nodes = parseLatex(tex);

  if (display) {
    return (
      <span
        className="my-2 flex justify-center text-lg italic"
        role="math"
        aria-label={tex}
      >
        <span>{renderNodes(nodes, 'm')}</span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-baseline italic" role="math" aria-label={tex}>
      {renderNodes(nodes, 'm')}
    </span>
  );
}
