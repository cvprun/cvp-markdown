import {useState} from 'react';

import {Button} from '@/ui/button';
import SlideTransition from '@/components/slides/SlideTransition';
import type {SlideTransition as SlideTransitionKind} from '@/types/slides';

import type {Meta, StoryObj} from '@storybook/react-vite';

const meta = {
  title: 'slides/SlideTransition',
  component: SlideTransition,
  parameters: {layout: 'centered'},
} satisfies Meta<typeof SlideTransition>;

export default meta;
type Story = StoryObj<typeof meta>;

const COLORS = ['#6366f1', '#ec4899', '#10b981', '#f59e0b'];

function Playground({transition}: {transition: SlideTransitionKind}) {
  const [index, setIndex] = useState(0);
  return (
    <div className="flex flex-col items-center gap-4">
      <div className="h-[270px] w-[480px] overflow-hidden rounded-lg border border-border">
        <SlideTransition index={index} transition={transition}>
          <div
            className="flex h-full w-full items-center justify-center text-3xl font-bold text-white"
            style={{background: COLORS[index % COLORS.length]}}
          >
            슬라이드 {index + 1}
          </div>
        </SlideTransition>
      </div>
      <div className="flex gap-2">
        <Button
          size="sm"
          variant="outline"
          onClick={() => setIndex(value => Math.max(value - 1, 0))}
        >
          이전
        </Button>
        <Button size="sm" onClick={() => setIndex(value => value + 1)}>
          다음
        </Button>
      </div>
    </div>
  );
}

export const SlideLeft: Story = {
  args: {index: 0, transition: 'slide-left', children: null},
  render: args => <Playground transition={args.transition} />,
};

export const Fade: Story = {
  args: {index: 0, transition: 'fade', children: null},
  render: args => <Playground transition={args.transition} />,
};

export const Zoom: Story = {
  args: {index: 0, transition: 'zoom', children: null},
  render: args => <Playground transition={args.transition} />,
};

export const SlideUp: Story = {
  args: {index: 0, transition: 'slide-up', children: null},
  render: args => <Playground transition={args.transition} />,
};
