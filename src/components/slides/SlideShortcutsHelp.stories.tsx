import SlideShortcutsHelp from '@/components/slides/SlideShortcutsHelp';

import type {Meta, StoryObj} from '@storybook/react-vite';

const meta = {
  title: 'slides/SlideShortcutsHelp',
  component: SlideShortcutsHelp,
  parameters: {layout: 'centered'},
} satisfies Meta<typeof SlideShortcutsHelp>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Open: Story = {
  args: {open: true},
};

export const Closed: Story = {
  args: {open: false},
};
