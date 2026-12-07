import DiagramEditorDialog from '@/components/editor/DiagramEditorDialog';

import type {Meta, StoryObj} from '@storybook/react-vite';

const meta = {
  title: 'editor/DiagramEditorDialog',
  component: DiagramEditorDialog,
} satisfies Meta<typeof DiagramEditorDialog>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Flowchart: Story = {
  args: {
    open: true,
    source:
      'graph TD\n  A[Start] --> B{Decision}\n  B -->|Yes| C[Do it]\n  B -->|No| D[Skip]',
  },
};

export const Sequence: Story = {
  args: {
    open: true,
    source:
      'sequenceDiagram\n  participant U as User\n  U->>S: Request\n  S-->>U: Response',
  },
};

export const Empty: Story = {
  args: {
    open: true,
    source: '',
  },
};
