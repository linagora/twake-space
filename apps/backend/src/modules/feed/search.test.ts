import { drizzle } from 'drizzle-orm/postgres-js'
import { afterAll, beforeAll, expect, it } from 'vitest'
import { createTestDb, type TestDb } from '../../infra/testing.ts'
import { listItems } from './items.ts'

const SPACE = '3b9e2c71-5d4a-4f0e-9c8b-1a2d6e7f8091'
const ALICE = '8f14e45f-ceea-467a-9575-1d1c2b0c4b2e'

let testDb: TestDb
beforeAll(async () => {
  testDb = await createTestDb()
  const { sql } = testDb
  await sql`
    insert into activity_events
      (source, event_id, space_id, type, category, object_type, object_id, content, time)
    select 'twake://drive', 'e' || n, ${SPACE}, 'com.twake.drive.file.created.v1',
      'files', 'file', 'f' || n,
      jsonb_build_object(
        'object', jsonb_build_object('title', 'report ' || n || '.odt'),
        'preview', md5(n::text) || ' ' || md5((n + 1)::text)
      ),
      now() - n * interval '1 minute'
    from generate_series(1, 5000) as n`
  await sql`
    insert into feed_cards
      (space_id, object_type, object_id, category, time, latest_event_id, latest_time)
    select space_id, object_type, object_id, category, time, id, time
    from activity_events`
  await sql`
    insert into feed_posts (space_id, author_id, body, time)
    select ${SPACE}, ${ALICE}, md5(n::text) || ' ' || md5((n + 2)::text),
      now() - n * interval '1 minute'
    from generate_series(1, 5000) as n`
  await sql`vacuum analyze activity_events, feed_cards, feed_posts`
})
afterAll(() => testDb.drop())

async function searchPlan(q: string): Promise<string> {
  const queries: { query: string; params: unknown[] }[] = []
  const db = drizzle({
    client: testDb.sql,
    logger: { logQuery: (query, params) => queries.push({ query, params }) }
  })
  await listItems(db, SPACE, { q, limit: 20, viewer: null })
  const page = queries[0]
  if (!page) throw new Error('no query')
  const plan = await testDb.sql.unsafe(
    `explain (format json) ${page.query}`,
    page.params as never[]
  )
  return JSON.stringify(plan)
}

it('reads the search indexes, not every card and post of the space', async () => {
  const plan = await searchPlan('roadmap')

  expect(plan).toContain('activity_events_search_index')
  expect(plan).toContain('feed_posts_search_index')
})
