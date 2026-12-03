import { config as dotenv } from 'dotenv'
dotenv({ path: '.env.local' })
const { Client } = await import('pg')
const c = new Client({ connectionString: process.env.DATABASE_URL })
await c.connect()
await c.query(`ALTER TABLE chat_sessions ADD COLUMN agent_typing_at timestamp with time zone`)
await c.query(`ALTER TABLE chat_sessions ADD COLUMN internal_notes varchar`)
await c.query(`ALTER TABLE chat_sessions ADD COLUMN tags varchar`)
await c.query(`
CREATE TABLE chat_settings_canned_responses (
  _order integer NOT NULL,
  _parent_id integer NOT NULL REFERENCES chat_settings(id) ON DELETE CASCADE,
  id varchar NOT NULL PRIMARY KEY,
  label varchar NOT NULL,
  text varchar NOT NULL
);
CREATE INDEX chat_settings_canned_responses__order_idx ON chat_settings_canned_responses(_order);
CREATE INDEX chat_settings_canned_responses_parent_id_idx ON chat_settings_canned_responses(_parent_id);
`)
console.log('done')
await c.end()
