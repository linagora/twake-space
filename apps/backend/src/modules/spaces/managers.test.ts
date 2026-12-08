import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import type { OrganizationRole } from '../../infra/ldap-rest.ts'
import { createTestDb, type TestDb } from '../../infra/testing.ts'
import { refreshForReads } from './managers.ts'
import { organizationMembers } from './schema.ts'

const ALICE = '8f14e45f-ceea-467a-9575-1d1c2b0c4b2e'
const BOB = 'c9f0f895-fb98-4b91-a1a4-7f3e2d1c0b5a'
const alice = { organizationId: 'org-1', userId: ALICE }

let testDb: TestDb
beforeAll(async () => {
  testDb = await createTestDb()
})
afterAll(() => testDb.drop())
beforeEach(() => testDb.db.delete(organizationMembers))

type Answer = { email: string; role: OrganizationRole } | undefined

function directory(answer: () => Promise<Answer>) {
  return { organizationRole: vi.fn(answer) }
}
const admin = () =>
  Promise.resolve<Answer>({ email: 'alice@example.com', role: 'admin' })
const ignore = () => {}

async function copiedRole() {
  const rows = await testDb.db
    .select({ role: organizationMembers.role })
    .from(organizationMembers)
  return rows[0]?.role
}

it('asks ldap-rest once a minute per person, whatever the reads', async () => {
  let at = 0
  const ldapRest = directory(admin)
  const refresh = refreshForReads(testDb.db, ldapRest, () => at)

  await Promise.all([refresh(alice, ignore), refresh(alice, ignore)])
  at = 59_000
  await refresh(alice, ignore)
  await refresh({ organizationId: 'org-1', userId: BOB }, ignore)

  expect(ldapRest.organizationRole.mock.calls).toEqual([
    ['org-1', ALICE],
    ['org-1', BOB]
  ])
  expect(await copiedRole()).toBe('admin')
})

it('waits for the first refresh of a person, not for the later ones', async () => {
  let at = 0
  let answer = admin
  const ldapRest = directory(() => answer())
  const refresh = refreshForReads(testDb.db, ldapRest, () => at)
  await refresh(alice, ignore)

  answer = () => new Promise<Answer>(() => {})
  at = 60_000

  await expect(refresh(alice, ignore)).resolves.toBeUndefined()
  at = 61_000
  await expect(refresh(alice, ignore)).resolves.toBeUndefined()
  expect(ldapRest.organizationRole).toHaveBeenCalledTimes(2)
})

it('reports a failed refresh and retries it on the next read', async () => {
  let fails = true
  const ldapRest = directory(() =>
    fails ? Promise.reject(new Error('ldap-rest down')) : admin()
  )
  const refresh = refreshForReads(testDb.db, ldapRest, () => 0)
  const onError = vi.fn()

  await refresh(alice, onError)
  fails = false
  await refresh(alice, onError)
  await vi.waitFor(async () => {
    expect(await copiedRole()).toBe('admin')
  })

  expect(onError).toHaveBeenCalledOnce()
  expect(ldapRest.organizationRole).toHaveBeenCalledTimes(2)
})
