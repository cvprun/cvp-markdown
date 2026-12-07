import SlideInkLayer from '@/components/slides/SlideInkLayer';

import type {Meta, StoryObj} from '@storybook/react-vite';

const PEN = {
  id: 'a',
  tool: 'pen' as const,
  color: '#ef4444',
  width: 4,
  points: [
    {x: 120, y: 380},
    {x: 260, y: 200},
    {x: 420, y: 360},
    {x: 600, y: 180},
  ],
};

const HIGHLIGHT = {
  id: 'b',
  tool: 'highlighter' as const,
  color: '#eab308',
  width: 24,
  points: [
    {x: 100, y: 120},
    {x: 520, y: 120},
  ],
};

const meta = {
  title: 'slides/SlideInkLayer',
  component: SlideInkLayer,
  parameters: {layout: 'fullscreen'},
  decorators: [
    Story => (
      <div className="relative h-[540px] w-[960px] bg-card">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof SlideInkLayer>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Pen: Story = {
  args: {strokes: [PEN], tool: 'pen'},
};

export const Highlighter: Story = {
  args: {strokes: [HIGHLIGHT], tool: 'highlighter', color: '#eab308', width: 24},
};

export const Mixed: Story = {
  args: {strokes: [HIGHLIGHT, PEN], tool: 'pen'},
};

export const Hidden: Story = {
  args: {strokes: [HIGHLIGHT, PEN], visible: false},
};

export const ReadOnly: Story = {
  args: {strokes: [HIGHLIGHT, PEN], readOnly: true},
};
