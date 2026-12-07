import SlideContextMenu from '@/components/slides/SlideContextMenu';

import type {Meta, StoryObj} from '@storybook/react-vite';

const meta = {
  title: 'slides/SlideContextMenu',
  component: SlideContextMenu,
  parameters: {layout: 'centered'},
  args: {
    current: 2,
    total: 8,
    children: (
      <div className="flex h-64 w-[480px] items-center justify-center rounded-lg border border-border bg-card text-muted-foreground">
        여기를 우클릭하세요
      </div>
    ),
  },
} satisfies Meta<typeof SlideContextMenu>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Arrow: Story = {};

export const PenWithInk: Story = {
  args: {tool: 'pen', color: '#ef4444', hasInk: true},
};

export const FirstSlide: Story = {
  args: {current: 0, total: 8},
};
