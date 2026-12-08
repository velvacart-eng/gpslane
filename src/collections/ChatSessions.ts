import type { CollectionConfig } from 'payload'

import { staffOnlyAccess } from '../lib/access'

/**
 * Live chat sessions — powers the /chat-admin live console.
 * One doc per visitor (visitorId uuid from the browser). Messages embedded
 * as an array; chats are short so this stays fast.
 */
export const ChatSessions: CollectionConfig = {
  slug: 'chat-sessions',
  admin: {
    useAsTitle: 'fullName',
    defaultColumns: ['fullName', 'phone', 'status', 'agentMode', 'lastSeenAt'],
  },
  access: staffOnlyAccess,
  fields: [
    { name: 'visitorId', type: 'text', required: true, index: true, admin: { readOnly: true, description: 'Client-generated uuid — one session per browser tab' } },

    // Lead details (from the map-update form via sessionStorage)
    { name: 'fullName', type: 'text' },
    { name: 'phone', type: 'text' },
    { name: 'deviceModel', type: 'text' },
    { name: 'country', type: 'text' },
    { name: 'requestNumber', type: 'text', admin: { description: 'Case ID e.g. MU-2026-12345' } },

    // Geo + device fingerprint (resolved server-side from IP + user-agent)
    { name: 'ip', type: 'text' },
    { name: 'city', type: 'text' },
    { name: 'region', type: 'text' },
    { name: 'countryName', type: 'text' },
    { name: 'deviceType', type: 'text', admin: { description: 'desktop | mobile | tablet' } },
    { name: 'os', type: 'text', admin: { description: 'Windows | macOS | iOS | Android | Linux' } },
    { name: 'browser', type: 'text' },
    { name: 'page', type: 'text', admin: { description: 'URL path the visitor is on' } },

    // State
    {
      name: 'status',
      type: 'select',
      required: true,
      defaultValue: 'active',
      options: [
        { label: 'Active', value: 'active' },
        { label: 'Ended', value: 'ended' },
      ],
      admin: { position: 'sidebar' },
    },
    {
      name: 'agentMode',
      type: 'checkbox',
      defaultValue: false,
      admin: { description: 'Human agent took over — Linda pauses replying' },
    },
    { name: 'lastSeenAt', type: 'date', admin: { description: 'Updated on every visitor poll — presence signal' } },
    { name: 'typingAt', type: 'date', admin: { description: 'Last time the visitor typed — drives the typing indicator', readOnly: true } },
    { name: 'agentTypingAt', type: 'date', admin: { description: 'Last time the agent typed — shown to visitor as typing', readOnly: true } },
    { name: 'internalNotes', type: 'textarea', admin: { description: 'Private notes — never shown to the visitor' } },
    { name: 'tags', type: 'text', admin: { description: 'Comma-separated labels e.g. hot-lead, callback, spam' } },

    // Transcript — sender: visitor | linda | admin
    {
      name: 'messages',
      type: 'array',
      fields: [
        {
          name: 'sender',
          type: 'select',
          required: true,
          options: [
            { label: 'Visitor', value: 'visitor' },
            { label: 'Linda (AI)', value: 'linda' },
            { label: 'Agent', value: 'admin' },
          ],
        },
        { name: 'content', type: 'textarea', required: true },
        { name: 'at', type: 'date' },
        {
          name: 'status',
          type: 'select',
          defaultValue: 'sent',
          options: [
            { label: 'Sent', value: 'sent' },
            { label: 'Delivered', value: 'delivered' },
            { label: 'Seen', value: 'seen' },
          ],
          admin: { description: 'Receipt state for outbound (Linda/agent) messages — visitor messages are always seen' },
        },
      ],
    },
  ],
}
