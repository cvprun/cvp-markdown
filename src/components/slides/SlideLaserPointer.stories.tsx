import SlideLaserPointer from '@/components/slides/SlideLaserPointer';

import type {Meta, StoryObj} from '@storybook/react-vite';

const meta = {
  title: 'slides/SlideLaserPointer',
  component: SlideLaserPointer,
  parameters: {layout: 'fullscreen'},
  decorators: [
    Story => (
      <div className="relative h-[540px] w-[960px] bg-card">
        <p className="p-8 text-muted-foreground">
          이 영역 위에서 포인터를 움직이면 레이저 점이 따라옵니다.
        </p>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof SlideLaserPointer>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Active: Story = {
  args: {active: true},
};

export const Blue: Story = {
  args: {active: true, color: '#3b82f6'},
};

export const Inactive: Story = {
  args: {active: false},
};
