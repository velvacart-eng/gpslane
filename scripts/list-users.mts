import { config as dotenv } from 'dotenv'
dotenv({ path: '.env.local' })
const { Client } = await import('pg')
const c = new Client({ connectionString: process.env.DATABASE_URL })
await c.connect()
const r = await c.query(`select id, email, name, role from users order by id`)
console.log(JSON.stringify(r.rows, null, 1))
await c.end()
