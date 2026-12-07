import DiagramView from '@/components/DiagramView';

import type {Meta, StoryObj} from '@storybook/react-vite';

const meta = {
  title: 'markdown/DiagramView',
  component: DiagramView,
} satisfies Meta<typeof DiagramView>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Flowchart: Story = {
  args: {
    source:
      'graph TD\n  A[Start] --> B{Decision}\n  B -->|Yes| C[Do it]\n  B -->|No| D[Skip]\n  C --> E[End]\n  D --> E',
  },
};

export const FlowchartLR: Story = {
  args: {
    source: 'flowchart LR\n  A(Input) --> B[Process] --> C((Output))',
  },
};

export const Sequence: Story = {
  args: {
    source:
      'sequenceDiagram\n  participant U as User\n  participant S as Server\n  U->>S: Request\n  S-->>U: Response',
  },
};

export const ParseError: Story = {
  args: {
    source: 'gantt\n  title Unsupported',
  },
};
