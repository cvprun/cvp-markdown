import MarkdownView from '@/components/MarkdownView';

import type {Meta, StoryObj} from '@storybook/react-vite';

const meta = {
  title: 'markdown/MarkdownView',
  component: MarkdownView,
} satisfies Meta<typeof MarkdownView>;

export default meta;
type Story = StoryObj<typeof meta>;

const KITCHEN_SINK = `# Wiki Markdown

기본 서식: **굵게**, *기울임*, ~~취소선~~, \`inline code\`, [링크](https://example.com)

위키 링크: [[Home]] 그리고 [[Missing Page|라벨]]

뱃지: :badge[build|passing|green] :badge[version|1.0|blue]

수식 인라인 $e^{i\\pi} + 1 = 0$ 과 블록:

$$
\\frac{-b \\pm \\sqrt{b^{2} - 4ac}}{2a}
$$

## 코드

\`\`\`ts
const greet = (name: string) => \`Hello, \${name}!\`;
\`\`\`

## 다이어그램

\`\`\`mermaid
graph TD
  A[Start] --> B{OK?}
  B -->|Yes| C[Ship]
  B -->|No| D[Fix]
\`\`\`

## 목록과 표

- [x] 완료된 일
- [ ] 남은 일
  - 하위 항목

| 이름 | 값 |
|:-----|---:|
| 알파 | 1 |

> 인용문도 지원합니다.

---

::embed{type=chart id=demo}
`;

export const KitchenSink: Story = {
  args: {
    markdown: KITCHEN_SINK,
    existingTitles: new Set(['home']),
  },
};

export const Empty: Story = {
  args: {
    markdown: '',
  },
};
