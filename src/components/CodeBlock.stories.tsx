import CodeBlock from '@/components/CodeBlock';

import type {Meta, StoryObj} from '@storybook/react-vite';

const meta = {
  title: 'markdown/CodeBlock',
  component: CodeBlock,
} satisfies Meta<typeof CodeBlock>;

export default meta;
type Story = StoryObj<typeof meta>;

export const TypeScript: Story = {
  args: {
    lang: 'ts',
    code: 'const greet = (name: string) => {\n  // say hello\n  return `Hello, ${name}!`;\n};',
  },
};

export const Sql: Story = {
  args: {
    lang: 'sql',
    code: "SELECT id, title FROM wiki_pages WHERE project_id = 'abc' ORDER BY title;",
  },
};

export const PlainText: Story = {
  args: {
    lang: '',
    code: 'no highlighting here',
  },
};
