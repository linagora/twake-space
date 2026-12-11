import { randomUUID } from 'node:crypto'
import { migrateDb } from '@linagora/twake-node-server/postgres'
import postgres from 'postgres'
import { createDb, migrationsFolder, type Db } from './db.ts'

const SERVER_URL =
  process.env.TEST_DATABASE_URL ??
  'postgres://twake_space:twake_space@localhost:5432/twake_space'

export interface TestDb {
  db: Db
  sql: postgres.Sql
  url: string
  drop(): Promise<void>
}

// One migrated database per test file, so files run in parallel.
export async function createTestDb({ migrated = true } = {}): Promise<TestDb> {
  const name = `test_${randomUUID().replaceAll('-', '')}`
  const server = postgres(SERVER_URL, { max: 1, onnotice: () => undefined })
  await server.unsafe(`create database ${name}`)
  const url = new URL(SERVER_URL)
  url.pathname = `/${name}`
  const { sql, db } = createDb(url.toString())
  if (migrated) await migrateDb(sql, migrationsFolder)
  return {
    db,
    sql,
    url: url.toString(),
    async drop() {
      await sql.end()
      await server.unsafe(`drop database ${name}`)
      await server.end()
    }
  }
}
