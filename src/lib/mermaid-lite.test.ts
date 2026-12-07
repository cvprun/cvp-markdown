import {describe, expect, it} from 'vitest';

import {parseDiagram} from '@/lib/mermaid-lite';

describe('parseDiagram flowchart', () => {
  it('parses nodes, shapes and edges', () => {
    const model = parseDiagram(
      'graph TD\n  A[Start] --> B{Decision}\n  B -->|Yes| C(Round)\n  B -.-> D((Circle))'
    );
    if (model.type !== 'flowchart') throw new Error('expected flowchart');

    const byId = new Map(model.nodes.map(node => [node.id, node]));
    expect(byId.get('A')?.shape).toBe('rect');
    expect(byId.get('B')?.shape).toBe('diamond');
    expect(byId.get('C')?.shape).toBe('round');
    expect(byId.get('D')?.shape).toBe('circle');

    expect(model.edges).toHaveLength(3);
    expect(model.edges[1]).toMatchObject({from: 'B', to: 'C', label: 'Yes'});
    expect(model.edges[2]).toMatchObject({from: 'B', to: 'D', dashed: true});
  });

  it('ranks nodes downstream of their sources', () => {
    const model = parseDiagram('graph TD\n  A --> B\n  B --> C');
    if (model.type !== 'flowchart') throw new Error('expected flowchart');
    const byId = new Map(model.nodes.map(node => [node.id, node]));
    expect(byId.get('A')!.y).toBeLessThan(byId.get('B')!.y);
    expect(byId.get('B')!.y).toBeLessThan(byId.get('C')!.y);
  });

  it('lays out LR charts horizontally', () => {
    const model = parseDiagram('flowchart LR\n  A --> B');
    if (model.type !== 'flowchart') throw new Error('expected flowchart');
    const byId = new Map(model.nodes.map(node => [node.id, node]));
    expect(byId.get('A')!.x).toBeLessThan(byId.get('B')!.x);
  });

  it('parses edge chains', () => {
    const model = parseDiagram('graph TD\n  A --> B --> C');
    if (model.type !== 'flowchart') throw new Error('expected flowchart');
    expect(model.edges).toEqual([
      expect.objectContaining({from: 'A', to: 'B'}),
      expect.objectContaining({from: 'B', to: 'C'}),
    ]);
  });

  it('survives cycles', () => {
    const model = parseDiagram('graph TD\n  A --> B\n  B --> A');
    if (model.type !== 'flowchart') throw new Error('expected flowchart');
    expect(model.nodes).toHaveLength(2);
  });
});

describe('parseDiagram sequence', () => {
  it('parses participants with aliases and messages', () => {
    const model = parseDiagram(
      'sequenceDiagram\n  participant U as User\n  U->>S: Hello\n  S-->>U: World'
    );
    if (model.type !== 'sequence') throw new Error('expected sequence');
    expect(model.participants.map(p => p.id)).toEqual(['U', 'S']);
    expect(model.participants[0].label).toBe('User');
    expect(model.messages[0]).toMatchObject({from: 'U', to: 'S', label: 'Hello'});
    expect(model.messages[1]).toMatchObject({dashed: true});
    expect(model.messages[1].y).toBeGreaterThan(model.messages[0].y);
  });
});

describe('parseDiagram errors', () => {
  it('reports unsupported diagram types', () => {
    const model = parseDiagram('gantt\n  title x');
    expect(model.type).toBe('error');
  });

  it('reports empty sources', () => {
    expect(parseDiagram('  \n ').type).toBe('error');
  });
});
