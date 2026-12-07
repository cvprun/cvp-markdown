import SlideProgress from '@/components/slides/SlideProgress';

import type {Meta, StoryObj} from '@storybook/react-vite';

const meta = {
  title: 'slides/SlideProgress',
  component: SlideProgress,
  parameters: {layout: 'fullscreen'},
  decorators: [
    Story => (
      <div className="relative h-40 bg-background">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof SlideProgress>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Start: Story = {
  args: {current: 0, total: 8},
};

export const Middle: Story = {
  args: {current: 3, total: 8},
};

export const End: Story = {
  args: {current: 7, total: 8},
};
