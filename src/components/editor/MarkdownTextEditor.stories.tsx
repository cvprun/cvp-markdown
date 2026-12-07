import MarkdownTextEditor from '@/components/editor/MarkdownTextEditor';

import type {Meta, StoryObj} from '@storybook/react-vite';

const meta = {
  title: 'editor/MarkdownTextEditor',
  component: MarkdownTextEditor,
} satisfies Meta<typeof MarkdownTextEditor>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {
    value:
      '# 문서 제목\n\n본문 텍스트와 **강조**.\n\n- 목록 항목\n- [ ] 할 일\n\n> 인용\n\n```ts\nconst a = 1;\n```',
  },
};

export const Empty: Story = {
  args: {
    value: '',
  },
};

export const ReadOnly: Story = {
  args: {
    value: '# 읽기 전용',
    readOnly: true,
  },
};
