import type {ReactNode} from 'react';

import {useMarkdownI18n} from '@/i18n/useMarkdownI18n';
import {parseDiagram, type FlowNode} from '@/lib/mermaid-lite';

function nodeCenter(node: FlowNode): {cx: number; cy: number} {
  return {cx: node.x + node.width / 2, cy: node.y + node.height / 2};
}

// 노드 테두리와 만나는 점으로 화살표 끝을 당긴다 (사각형 근사)
function edgeEndpoint(
  from: FlowNode,
  to: FlowNode
): {x1: number; y1: number; x2: number; y2: number} {
  const a = nodeCenter(from);
  const b = nodeCenter(to);
  const dx = b.cx - a.cx;
  const dy = b.cy - a.cy;
  const clip = (node: FlowNode, dirX: number, dirY: number) => {
    const hw = node.width / 2;
    const hh = node.height / 2;
    const scale =
      1 / Math.max(Math.abs(dirX) / hw || 1e-9, Math.abs(dirY) / hh || 1e-9);
    return {x: dirX * Math.min(scale, 1), y: dirY * Math.min(scale, 1)};
  };
  const fromClip = clip(from, dx, dy);
  const toClip = clip(to, -dx, -dy);
  return {
    x1: a.cx + fromClip.x,
    y1: a.cy + fromClip.y,
    x2: b.cx + toClip.x,
    y2: b.cy + toClip.y,
  };
}

function renderShape(node: FlowNode, key: string): ReactNode {
  const common = {
    className: 'fill-background stroke-foreground/60',
    strokeWidth: 1.2,
  };
  switch (node.shape) {
    case 'round':
      return (
        <rect
          key={key}
          x={node.x}
          y={node.y}
          width={node.width}
          height={node.height}
          rx={node.height / 2}
          {...common}
        />
      );
    case 'circle': {
      const r = Math.max(node.width, node.height) / 2;
      const {cx, cy} = nodeCenter(node);
      return (
        <ellipse
          key={key}
          cx={cx}
          cy={cy}
          rx={r}
          ry={node.height / 2 + 8}
          {...common}
        />
      );
    }
    case 'diamond': {
      const {cx, cy} = nodeCenter(node);
      const points = [
        `${cx},${node.y - 4}`,
        `${node.x + node.width + 10},${cy}`,
        `${cx},${node.y + node.height + 4}`,
        `${node.x - 10},${cy}`,
      ].join(' ');
      return <polygon key={key} points={points} {...common} />;
    }
    default:
      return (
        <rect
          key={key}
          x={node.x}
          y={node.y}
          width={node.width}
          height={node.height}
          rx={4}
          {...common}
        />
      );
  }
}

export interface DiagramViewProps {
  /** Mermaid 서브셋 다이어그램 소스 (lib/mermaid-lite 참조) */
  source?: string;
}

/** flowchart / sequenceDiagram 을 SVG 로 렌더링한다 */
export default function DiagramView({source = ''}: DiagramViewProps) {
  const {t} = useMarkdownI18n();
  const model = parseDiagram(source);

  if (model.type === 'error') {
    return (
      <div className="rounded border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
        {t('wikiView.diagramError', {message: model.message})}
      </div>
    );
  }

  if (model.type === 'flowchart') {
    const byId = new Map(model.nodes.map(node => [node.id, node]));
    return (
      <svg
        viewBox={`0 0 ${model.width} ${model.height}`}
        width={model.width}
        height={model.height}
        className="max-w-full"
        role="img"
      >
        <defs>
          <marker
            id="wiki-arrow"
            viewBox="0 0 10 10"
            refX="9"
            refY="5"
            markerWidth="7"
            markerHeight="7"
            orient="auto-start-reverse"
          >
            <path d="M 0 0 L 10 5 L 0 10 z" className="fill-foreground/60" />
          </marker>
        </defs>
        {model.edges.map((edge, index) => {
          const from = byId.get(edge.from);
          const to = byId.get(edge.to);
          if (!from || !to) {
            return null;
          }
          const line = edgeEndpoint(from, to);
          const midX = (line.x1 + line.x2) / 2;
          const midY = (line.y1 + line.y2) / 2;
          return (
            <g key={`e-${index}`}>
              <line
                {...line}
                className="stroke-foreground/50"
                strokeWidth={1.2}
                strokeDasharray={edge.dashed ? '4 3' : undefined}
                markerEnd={edge.arrow ? 'url(#wiki-arrow)' : undefined}
              />
              {edge.label !== '' && (
                <text
                  x={midX}
                  y={midY - 4}
                  textAnchor="middle"
                  className="fill-muted-foreground text-[10px]"
                >
                  {edge.label}
                </text>
              )}
            </g>
          );
        })}
        {model.nodes.map(node => {
          const {cx, cy} = nodeCenter(node);
          return (
            <g key={node.id}>
              {renderShape(node, `s-${node.id}`)}
              <text
                x={cx}
                y={cy + 3.5}
                textAnchor="middle"
                className="fill-foreground text-[11px]"
              >
                {node.label}
              </text>
            </g>
          );
        })}
      </svg>
    );
  }

  // sequence diagram
  const byId = new Map(model.participants.map(p => [p.id, p]));
  const lifelineBottom = model.height - 16;
  return (
    <svg
      viewBox={`0 0 ${model.width} ${model.height}`}
      width={model.width}
      height={model.height}
      className="max-w-full"
      role="img"
    >
      <defs>
        <marker
          id="wiki-seq-arrow"
          viewBox="0 0 10 10"
          refX="9"
          refY="5"
          markerWidth="7"
          markerHeight="7"
          orient="auto-start-reverse"
        >
          <path d="M 0 0 L 10 5 L 0 10 z" className="fill-foreground/60" />
        </marker>
      </defs>
      {model.participants.map(participant => (
        <g key={participant.id}>
          <line
            x1={participant.x}
            y1={40}
            x2={participant.x}
            y2={lifelineBottom}
            className="stroke-foreground/25"
            strokeWidth={1}
            strokeDasharray="3 3"
          />
          <rect
            x={participant.x - 50}
            y={8}
            width={100}
            height={28}
            rx={4}
            className="fill-background stroke-foreground/60"
            strokeWidth={1.2}
          />
          <text
            x={participant.x}
            y={26}
            textAnchor="middle"
            className="fill-foreground text-[11px]"
          >
            {participant.label}
          </text>
        </g>
      ))}
      {model.messages.map((message, index) => {
        const from = byId.get(message.from);
        const to = byId.get(message.to);
        if (!from || !to) {
          return null;
        }
        return (
          <g key={`m-${index}`}>
            <line
              x1={from.x}
              y1={message.y}
              x2={to.x}
              y2={message.y}
              className="stroke-foreground/50"
              strokeWidth={1.2}
              strokeDasharray={message.dashed ? '4 3' : undefined}
              markerEnd="url(#wiki-seq-arrow)"
            />
            <text
              x={(from.x + to.x) / 2}
              y={message.y - 5}
              textAnchor="middle"
              className="fill-muted-foreground text-[10px]"
            >
              {message.label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
