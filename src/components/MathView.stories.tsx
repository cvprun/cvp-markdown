import MathView from '@/components/MathView';

import type {Meta, StoryObj} from '@storybook/react-vite';

const meta = {
  title: 'markdown/MathView',
  component: MathView,
} satisfies Meta<typeof MathView>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Inline: Story = {
  args: {
    tex: 'e^{i\\pi} + 1 = 0',
  },
};

export const DisplayMode: Story = {
  args: {
    tex: '\\frac{-b \\pm \\sqrt{b^{2} - 4ac}}{2a}',
    display: true,
  },
};

export const BigOperator: Story = {
  args: {
    tex: '\\sum_{i=1}^{n} x_i \\leq \\infty',
    display: true,
  },
};
