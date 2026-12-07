import SlideZoomPicker from '@/components/slides/SlideZoomPicker';

import type {Meta, StoryObj} from '@storybook/react-vite';

const meta = {
  title: 'slides/SlideZoomPicker',
  component: SlideZoomPicker,
  parameters: {layout: 'fullscreen'},
  decorators: [
    Story => (
      <div className="relative h-[540px] w-[960px] bg-card">
        <div className="grid h-full w-full grid-cols-3 grid-rows-3">
          {Array.from({length: 9}, (_, index) => (
            <div
              key={index}
              className="flex items-center justify-center border border-border text-4xl font-bold"
            >
              {index + 1}
            </div>
          ))}
        </div>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof SlideZoomPicker>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Double: Story = {
  args: {zoom: 2},
};

export const Quadruple: Story = {
  args: {zoom: 4},
};
