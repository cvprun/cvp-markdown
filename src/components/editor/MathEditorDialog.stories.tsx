import MathEditorDialog from '@/components/editor/MathEditorDialog';

import type {Meta, StoryObj} from '@storybook/react-vite';

const meta = {
  title: 'editor/MathEditorDialog',
  component: MathEditorDialog,
} satisfies Meta<typeof MathEditorDialog>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {
    open: true,
    tex: '\\frac{a}{b} + \\sqrt{c}',
    displayMode: true,
  },
};

export const InlineMode: Story = {
  args: {
    open: true,
    tex: 'e^{i\\pi}',
    displayMode: false,
  },
};
