import MarkdownVisualEditor from '@/components/editor/MarkdownVisualEditor';

import type {Meta, StoryObj} from '@storybook/react-vite';

const meta = {
  title: 'editor/MarkdownVisualEditor',
  component: MarkdownVisualEditor,
} satisfies Meta<typeof MarkdownVisualEditor>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {
    value:
      '# 비주얼 편집\n\n블록을 클릭하면 해당 블록의 Markdown 소스를 편집합니다.\n\n- 항목 1\n- 항목 2\n\n```mermaid\ngraph LR\n  A --> B\n```',
    existingTitles: new Set(['home']),
  },
};

export const Empty: Story = {
  args: {
    value: '',
  },
};
