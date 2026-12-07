import SlideControlStrip from '@/components/slides/SlideControlStrip';

import type {Meta, StoryObj} from '@storybook/react-vite';

const meta = {
  title: 'slides/SlideControlStrip',
  component: SlideControlStrip,
  parameters: {layout: 'fullscreen'},
  decorators: [
    Story => (
      <div className="relative h-72 bg-card">
        <Story />
      </div>
    ),
  ],
  args: {current: 2, total: 8},
} satisfies Meta<typeof SlideControlStrip>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Arrow: Story = {
  args: {tool: 'arrow'},
};

export const PenSelected: Story = {
  args: {tool: 'pen', color: '#ef4444', width: 4, hasInk: true, canUndo: true},
};

export const HighlighterSelected: Story = {
  args: {tool: 'highlighter', color: '#eab308', width: 20},
};

export const FirstSlide: Story = {
  args: {current: 0, total: 8},
};

export const LastSlide: Story = {
  args: {current: 7, total: 8},
};
