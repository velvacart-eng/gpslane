import { config as dotenv } from 'dotenv'
dotenv({ path: '.env.local' })
const { Client } = await import('pg')
const c = new Client({ connectionString: process.env.DATABASE_URL })
await c.connect()
await c.query(`CREATE TYPE enum_chat_sessions_messages_status AS ENUM ('sent', 'delivered', 'seen')`)
await c.query(`ALTER TABLE chat_sessions_messages ADD COLUMN status enum_chat_sessions_messages_status`)
console.log('done')
await c.end()
