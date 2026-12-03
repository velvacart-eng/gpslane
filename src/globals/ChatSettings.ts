import type { GlobalConfig } from 'payload'

import { staffWrite } from '../lib/access'

/**
 * Live-chat widget appearance — edited in Payload admin under Globals.
 * Read by the AiChat widget on the storefront.
 */
export const ChatSettings: GlobalConfig = {
  slug: 'chat-settings',
  label: 'Live Chat Widget',
  access: {
    read: staffWrite,
    update: staffWrite,
  },
  fields: [
    {
      name: 'position',
      type: 'select',
      defaultValue: 'right',
      options: [
        { label: 'Bottom right', value: 'right' },
        { label: 'Bottom left', value: 'left' },
      ],
      admin: { description: 'Which corner the chat bubble sits in' },
    },
    {
      name: 'primaryColor',
      type: 'text',
      defaultValue: '#16a34a',
      admin: { description: 'Hex color — chat header, user bubbles, send button (e.g. #2563eb)' },
    },
    { name: 'headerTitle', type: 'text', defaultValue: 'GPS Lane Support' },
    { name: 'headerSubtitle', type: 'text', defaultValue: 'We typically reply instantly' },
    {
      name: 'welcomeMessage',
      type: 'textarea',
      defaultValue: 'Hi there! I\u2019m Linda from GPS Lane support. How can I help you today?',
      admin: { description: 'First message visitors see when they open the chat' },
    },
    {
      name: 'agentName',
      type: 'text',
      defaultValue: 'Linda',
      admin: { description: 'Name shown in the chat header' },
    },
    {
      name: 'cannedResponses',
      type: 'array',
      label: 'Canned replies',
      admin: { description: 'Quick replies available to agents in /chat-admin' },
      fields: [
        { name: 'label', type: 'text', required: true, admin: { description: 'Short name shown in the dropdown' } },
        { name: 'text', type: 'textarea', required: true },
      ],
    },
  ],
}
