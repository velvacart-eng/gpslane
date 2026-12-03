import { config as dotenv } from 'dotenv'
dotenv({ path: '.env.local' })
const { Client } = await import('pg')
const c = new Client({ connectionString: process.env.DATABASE_URL })
await c.connect()
await c.query(`ALTER TABLE chat_sessions ADD COLUMN typing_at timestamp with time zone`)
await c.query(`CREATE TYPE enum_chat_settings_position AS ENUM ('right','left')`)
await c.query(`
CREATE TABLE chat_settings (
  id serial PRIMARY KEY,
  position enum_chat_settings_position,
  primary_color varchar,
  header_title varchar,
  header_subtitle varchar,
  welcome_message varchar,
  agent_name varchar,
  updated_at timestamp with time zone NOT NULL,
  created_at timestamp with time zone NOT NULL
)`)
console.log('done')
await c.end()
