import { config as dotenv } from 'dotenv'
dotenv({ path: '.env.local' })
const { Client } = await import('pg')
const c = new Client({ connectionString: process.env.DATABASE_URL })
await c.connect()
const r = await c.query(`select column_name, data_type from information_schema.columns where table_name='pricing_settings' order by ordinal_position`)
console.log(r.rows.map(x => `${x.column_name} ${x.data_type}`).join('\n'))
await c.end()
