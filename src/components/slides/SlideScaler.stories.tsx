import SlideScaler from '@/components/slides/SlideScaler';

import type {Meta, StoryObj} from '@storybook/react-vite';

const CANVAS = (
  <div className="grid h-full w-full grid-cols-3 grid-rows-3">
    {Array.from({length: 9}, (_, index) => (
      <div
        key={index}
        className="flex items-center justify-center border border-border bg-background text-3xl font-bold"
      >
        {index + 1}
      </div>
    ))}
  </div>
);

const meta = {
  title: 'slides/SlideScaler',
  component: SlideScaler,
  parameters: {layout: 'fullscreen'},
  decorators: [
    Story => (
      <div className="h-96 bg-muted p-6">
        <Story />
      </div>
    ),
  ],
  args: {children: CANVAS},
} satisfies Meta<typeof SlideScaler>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const ZoomedCenter: Story = {
  args: {zoom: 2},
};

export const ZoomedCorner: Story = {
  // 왼쪽 위 모서리를 보려 해도 슬라이드 밖이 드러나지 않게 중심이 갇힌다.
  args: {zoom: 2, origin: {x: 0, y: 0}},
};

export const Pannable: Story = {
  args: {zoom: 3, origin: {x: 480, y: 270}, pannable: true},
};
