/**
 * 자체 구현 Mermaid 서브셋 파서 + 레이아웃 엔진.
 * flowchart(graph TD/LR)와 sequenceDiagram 을 지원하며, 좌표가 계산된
 * 데이터 모델을 돌려준다. SVG 렌더링은 components/wiki/DiagramView 가 담당한다.
 */

export type FlowNodeShape = 'rect' | 'round' | 'circle' | 'diamond';

export interface FlowNode {
  id: string;
  label: string;
  shape: FlowNodeShape;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface FlowEdge {
  from: string;
  to: string;
  label: string;
  dashed: boolean;
  arrow: boolean;
}

export interface FlowchartModel {
  type: 'flowchart';
  direction: 'TD' | 'LR';
  nodes: FlowNode[];
  edges: FlowEdge[];
  width: number;
  height: number;
}

export interface SequenceParticipant {
  id: string;
  label: string;
  x: number;
}

export interface SequenceMessage {
  from: string;
  to: string;
  label: string;
  dashed: boolean;
  y: number;
}

export interface SequenceModel {
  type: 'sequence';
  participants: SequenceParticipant[];
  messages: SequenceMessage[];
  width: number;
  height: number;
}

export type DiagramModel = FlowchartModel | SequenceModel;

export interface DiagramParseError {
  type: 'error';
  message: string;
}

const NODE_WIDTH_PER_CHAR = 8.5;
const NODE_MIN_WIDTH = 60;
const NODE_HEIGHT = 38;
const RANK_GAP = 70;
const SIBLING_GAP = 28;
const DIAGRAM_PADDING = 16;

const PARTICIPANT_GAP = 160;
const MESSAGE_GAP = 44;
const SEQUENCE_TOP = 56;

// `A[Label]`, `B(Label)`, `C((Label))`, `D{Label}` 또는 베어 id
const NODE_REF_RE = /^([\w-]+)(?:(\(\(|\[|\(|\{)(.*?)(\)\)|\]|\)|\}))?$/;

function parseNodeRef(
  raw: string
): {id: string; label: string; shape: FlowNodeShape} | null {
  const match = NODE_REF_RE.exec(raw.trim());
  if (!match) {
    return null;
  }
  const id = match[1];
  const open = match[2];
  const label = (match[3] ?? '').trim() || id;
  let shape: FlowNodeShape = 'rect';
  if (open === '((') {
    shape = 'circle';
  } else if (open === '(') {
    shape = 'round';
  } else if (open === '{') {
    shape = 'diamond';
  }
  return {id, label, shape};
}

// `-->`, `---`, `-.->`, `==>`, `-->|label|` 형태의 엣지 연산자
const EDGE_RE = /\s(-{2,3}>|-{3}|={2,3}>|-\.{1,2}->)(?:\|([^|]*)\|)?\s/;

function parseFlowchart(lines: string[], direction: 'TD' | 'LR'): FlowchartModel {
  const nodes = new Map<string, {label: string; shape: FlowNodeShape}>();
  const edges: FlowEdge[] = [];

  const ensureNode = (raw: string): string | null => {
    const ref = parseNodeRef(raw);
    if (!ref) {
      return null;
    }
    const existing = nodes.get(ref.id);
    // 라벨이 명시된 참조가 베어 참조보다 우선한다
    if (!existing || ref.label !== ref.id) {
      nodes.set(ref.id, {label: ref.label, shape: ref.shape});
    }
    return ref.id;
  };

  for (const line of lines) {
    // 체인 `A --> B --> C` 를 세그먼트로 분해
    let rest = ` ${line.trim()} `;
    let leftRaw: string | null = null;
    while (true) {
      const match = EDGE_RE.exec(rest);
      if (!match) {
        break;
      }
      const op = match[1];
      const label = (match[2] ?? '').trim();
      const left = rest.slice(0, match.index).trim();
      rest = ` ${rest.slice(match.index + match[0].length)}`;

      const fromId = leftRaw === null ? ensureNode(left) : leftRaw;
      // 우변은 다음 엣지 연산자 전까지
      const next = EDGE_RE.exec(rest);
      const right = (next ? rest.slice(0, next.index) : rest).trim();
      const toId = ensureNode(right);

      if (fromId && toId) {
        edges.push({
          from: fromId,
          to: toId,
          label,
          dashed: op.includes('.'),
          arrow: op.endsWith('>'),
        });
      }
      leftRaw = toId;
    }
    if (leftRaw === null) {
      // 엣지 없는 단독 노드 선언
      const solo = line.trim();
      if (solo !== '') {
        ensureNode(solo);
      }
    }
  }

  // BFS 로 rank(레벨) 결정 — 진입 차수 0 인 노드부터
  const incoming = new Map<string, number>();
  for (const id of nodes.keys()) {
    incoming.set(id, 0);
  }
  for (const edge of edges) {
    incoming.set(edge.to, (incoming.get(edge.to) ?? 0) + 1);
  }
  const rank = new Map<string, number>();
  const queue: string[] = [];
  for (const [id, count] of incoming) {
    if (count === 0) {
      rank.set(id, 0);
      queue.push(id);
    }
  }
  if (queue.length === 0 && nodes.size > 0) {
    // 사이클뿐인 그래프 — 첫 노드를 시작점으로
    const first = [...nodes.keys()][0];
    rank.set(first, 0);
    queue.push(first);
  }
  while (queue.length > 0) {
    const id = queue.shift()!;
    const currentRank = rank.get(id)!;
    for (const edge of edges) {
      if (edge.from !== id) {
        continue;
      }
      const proposed = currentRank + 1;
      if ((rank.get(edge.to) ?? -1) < proposed) {
        // 사이클 가드: rank 가 노드 수를 넘으면 중단
        if (proposed <= nodes.size) {
          rank.set(edge.to, proposed);
          queue.push(edge.to);
        }
      }
    }
  }
  for (const id of nodes.keys()) {
    if (!rank.has(id)) {
      rank.set(id, 0);
    }
  }

  // rank 별로 그룹핑 후 좌표 계산
  const ranks = new Map<number, string[]>();
  for (const [id, level] of rank) {
    const list = ranks.get(level) ?? [];
    list.push(id);
    ranks.set(level, list);
  }

  const placed: FlowNode[] = [];
  const sortedLevels = [...ranks.keys()].sort((a, b) => a - b);
  let maxMain = 0;
  let maxCross = 0;

  for (const level of sortedLevels) {
    const ids = ranks.get(level)!;
    let crossOffset = 0;
    for (const id of ids) {
      const def = nodes.get(id)!;
      const width = Math.max(
        NODE_MIN_WIDTH,
        def.label.length * NODE_WIDTH_PER_CHAR + 24
      );
      const height = def.shape === 'diamond' ? NODE_HEIGHT + 14 : NODE_HEIGHT;
      const main = level * (NODE_HEIGHT + RANK_GAP);

      const node: FlowNode =
        direction === 'TD'
          ? {
              id,
              label: def.label,
              shape: def.shape,
              x: crossOffset,
              y: main,
              width,
              height,
            }
          : {
              id,
              label: def.label,
              shape: def.shape,
              x: main * 1.8,
              y: crossOffset,
              width,
              height,
            };
      placed.push(node);
      crossOffset += (direction === 'TD' ? width : height) + SIBLING_GAP;
    }
    maxCross = Math.max(maxCross, crossOffset - SIBLING_GAP);
    maxMain = Math.max(maxMain, level * (NODE_HEIGHT + RANK_GAP) + NODE_HEIGHT);
  }

  // 각 rank 를 가운데 정렬
  for (const level of sortedLevels) {
    const ids = new Set(ranks.get(level)!);
    const group = placed.filter(node => ids.has(node.id));
    if (direction === 'TD') {
      const span =
        Math.max(...group.map(node => node.x + node.width)) -
        Math.min(...group.map(node => node.x));
      const shift = (maxCross - span) / 2;
      group.forEach(node => {
        node.x += shift + DIAGRAM_PADDING;
        node.y += DIAGRAM_PADDING;
      });
    } else {
      const span =
        Math.max(...group.map(node => node.y + node.height)) -
        Math.min(...group.map(node => node.y));
      const shift = (maxCross - span) / 2;
      group.forEach(node => {
        node.y += shift + DIAGRAM_PADDING;
        node.x += DIAGRAM_PADDING;
      });
    }
  }

  const width =
    direction === 'TD'
      ? maxCross + DIAGRAM_PADDING * 2
      : maxMain * 1.8 + Math.max(...placed.map(n => n.width), 0) + DIAGRAM_PADDING;
  const height =
    direction === 'TD' ? maxMain + DIAGRAM_PADDING * 2 : maxCross + DIAGRAM_PADDING * 2;

  return {
    type: 'flowchart',
    direction,
    nodes: placed,
    edges,
    width: Math.max(width, NODE_MIN_WIDTH),
    height: Math.max(height, NODE_HEIGHT),
  };
}

const SEQ_MESSAGE_RE = /^([\w-]+?)\s*(-->>|->>|-->|->)\s*([\w-]+)\s*:\s*(.*)$/;
const SEQ_PARTICIPANT_RE = /^(?:participant|actor)\s+([\w-]+)(?:\s+as\s+(.+))?$/;

function parseSequence(lines: string[]): SequenceModel {
  const order: string[] = [];
  const labels = new Map<string, string>();
  const rawMessages: Array<{from: string; to: string; label: string; dashed: boolean}> =
    [];

  const ensureParticipant = (id: string, label?: string) => {
    if (!order.includes(id)) {
      order.push(id);
    }
    if (label || !labels.has(id)) {
      labels.set(id, label ?? id);
    }
  };

  for (const line of lines) {
    const participant = SEQ_PARTICIPANT_RE.exec(line);
    if (participant) {
      ensureParticipant(participant[1], participant[2]?.trim());
      continue;
    }
    const message = SEQ_MESSAGE_RE.exec(line);
    if (message) {
      ensureParticipant(message[1]);
      ensureParticipant(message[3]);
      rawMessages.push({
        from: message[1],
        to: message[3],
        label: message[4].trim(),
        dashed: message[2].startsWith('--'),
      });
    }
  }

  const participants: SequenceParticipant[] = order.map((id, index) => ({
    id,
    label: labels.get(id) ?? id,
    x: DIAGRAM_PADDING + 60 + index * PARTICIPANT_GAP,
  }));

  const messages: SequenceMessage[] = rawMessages.map((message, index) => ({
    ...message,
    y: SEQUENCE_TOP + (index + 1) * MESSAGE_GAP,
  }));

  return {
    type: 'sequence',
    participants,
    messages,
    width:
      DIAGRAM_PADDING * 2 +
      120 +
      Math.max(participants.length - 1, 0) * PARTICIPANT_GAP,
    height: SEQUENCE_TOP + (messages.length + 1) * MESSAGE_GAP + 40,
  };
}

export function parseDiagram(source: string): DiagramModel | DiagramParseError {
  const lines = source
    .split('\n')
    .map(line => line.trim())
    .filter(line => line !== '' && !line.startsWith('%%'));

  if (lines.length === 0) {
    return {type: 'error', message: 'Empty diagram'};
  }

  const header = lines[0];
  const flow = /^(?:graph|flowchart)\s+(TD|TB|LR|RL|BT)\s*$/i.exec(header);
  if (flow) {
    const raw = flow[1].toUpperCase();
    const direction: 'TD' | 'LR' = raw === 'LR' || raw === 'RL' ? 'LR' : 'TD';
    return parseFlowchart(lines.slice(1), direction);
  }

  if (/^sequenceDiagram$/i.test(header)) {
    return parseSequence(lines.slice(1));
  }

  return {
    type: 'error',
    message: `Unsupported diagram type: "${header.split(/\s/)[0]}"`,
  };
}

/** 다이어그램 편집 팝업의 템플릿 정의 — [키, 소스] */
export const DIAGRAM_TEMPLATES: ReadonlyArray<readonly [string, string]> = [
  [
    'flowchart',
    'graph TD\n  A[Start] --> B{Decision}\n  B -->|Yes| C[Do it]\n  B -->|No| D[Skip]\n  C --> E[End]\n  D --> E',
  ],
  [
    'sequence',
    'sequenceDiagram\n  participant U as User\n  participant S as Server\n  U->>S: Request\n  S-->>U: Response',
  ],
];
