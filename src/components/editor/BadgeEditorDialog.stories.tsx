import BadgeEditorDialog from '@/components/editor/BadgeEditorDialog';

import type {Meta, StoryObj} from '@storybook/react-vite';

const meta = {
  title: 'editor/BadgeEditorDialog',
  component: BadgeEditorDialog,
} satisfies Meta<typeof BadgeEditorDialog>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {
    open: true,
    label: 'build',
    message: 'passing',
    color: 'green',
  },
};

export const Empty: Story = {
  args: {
    open: true,
    label: '',
    message: '',
    color: 'blue',
  },
};
