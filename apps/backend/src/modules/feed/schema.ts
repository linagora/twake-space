import { sql, type AnyColumn } from 'drizzle-orm'
import {
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  unique,
  uuid
} from 'drizzle-orm/pg-core'
import { timestamptz } from '../../infra/db.ts'
import { apiTokens } from '../tokens/schema.ts'

// A user's id is null when only their email was sent and no space member has it.
export type Actor =
  | { type: 'user'; id: string | null; email: string | null }
  | { type: 'token'; id: string; name: string }
  | { type: 'deleted_user' }

export const feedCategory = pgEnum('feed_category', [
  'messages',
  'files',
  'activities',
  'events'
])

// What the feed search matches, one line each, so that a search never matches
// across two of them: an event's title and preview, and a post's body and
// poll options. An index serves a search only on the very same expression.
export const eventSearchText = (content: AnyColumn) =>
  sql`(coalesce(${content}->'object'->>'title', '') || E'\\n' || coalesce(${content}->>'preview', ''))`

export const postSearchText = (body: AnyColumn, pollOptions: AnyColumn) =>
  sql`(${body} || coalesce(E'\\n' || text_array_lines(${pollOptions}), ''))`

export const activityEvents = pgTable(
  'activity_events',
  {
    id: uuid().primaryKey().defaultRandom(),
    source: text().notNull(),
    eventId: text('event_id').notNull(),
    // Null for a B2C user's event.
    organizationId: text('organization_id'),
    // Null for an object outside any space: used for personal notifications only.
    spaceId: uuid('space_id'),
    type: text().notNull(),
    category: feedCategory().notNull(),
    // Null for an event no one in particular made.
    actor: jsonb().$type<Actor>(),
    objectType: text('object_type').notNull(),
    objectId: text('object_id').notNull(),
    content: jsonb().notNull(),
    time: timestamptz('time').notNull(),
    createdAt: timestamptz('created_at').notNull().defaultNow()
  },
  table => [
    unique().on(table.source, table.eventId),
    index('activity_events_search_index')
      .using('gin', sql`${eventSearchText(table.content)} gin_trgm_ops`)
      .where(sql`${table.spaceId} is not null`),
    index().on(table.spaceId, table.objectType, table.objectId, table.time),
    // For a late provisioned event to find the events on its container.
    index('activity_events_unattached_idx')
      .on(
        sql`(${table.content}->'object'->'container'->>'kind')`,
        sql`(${table.content}->'object'->'container'->>'id')`
      )
      .where(sql`${table.spaceId} is null`),
    index().on(table.createdAt)
  ]
)

// One per object in a space: later events about it change the card in place.
export const feedCards = pgTable(
  'feed_cards',
  {
    id: uuid().primaryKey().defaultRandom(),
    spaceId: uuid('space_id').notNull(),
    objectType: text('object_type').notNull(),
    objectId: text('object_id').notNull(),
    // Set on a Drive folder digest, which is one per member.
    memberId: uuid('member_id'),
    category: feedCategory().notNull(),
    // The first event's, so the card keeps its place in the feed; a folder
    // digest's latest window's, so it moves to the top.
    time: timestamptz('time').notNull(),
    latestEventId: uuid('latest_event_id')
      .notNull()
      .references(() => activityEvents.id, { onDelete: 'cascade' }),
    latestTime: timestamptz('latest_time').notNull()
  },
  table => [
    unique()
      .on(table.spaceId, table.objectType, table.objectId, table.memberId)
      .nullsNotDistinct(),
    index().on(table.spaceId, table.time, table.id),
    // For the cards active since an instant, newest activity first.
    index().on(table.spaceId, table.latestTime, table.id)
  ]
)

export const feedPostKind = pgEnum('feed_post_kind', [
  'text',
  'poll',
  'yes_no',
  'approval',
  'announcement',
  'feedback',
  'form'
])

// A choice field's answer is the index of its option.
export type FormField =
  | { label: string; kind: 'text' }
  | { label: string; kind: 'choice'; options: string[] }

export type FormAnswer = string | number

export const feedPosts = pgTable(
  'feed_posts',
  {
    id: uuid().primaryKey().defaultRandom(),
    spaceId: uuid('space_id').notNull(),
    // Null once the author's account is deleted, and for a token's post.
    authorId: uuid('author_id'),
    // Set for a post an API token wrote: the token signs it, not its account.
    authorTokenId: uuid('author_token_id').references(() => apiTokens.id),
    kind: feedPostKind().notNull().default('text'),
    // On a poll, a yes/no question, an approval or a feedback request, its
    // question; on a form, its title.
    body: text().notNull(),
    // Written from a JS Date, at the milliseconds the feed cursor carries.
    time: timestamptz('time').notNull(),
    editedAt: timestamptz('edited_at'),
    // Set on a poll only: a yes/no question's two answers are fixed, not stored.
    pollOptions: text('poll_options').array(),
    // A member's several picks go to `feed_poll_choices`, not to the votes.
    pollMultiple: boolean('poll_multiple').notNull().default(false),
    // Its votes count, but no one sees who cast them.
    pollAnonymous: boolean('poll_anonymous').notNull().default(false),
    // Set on a form only.
    formFields: jsonb('form_fields').$type<FormField[]>(),
    // Closes a poll, a yes/no question, an approval, a feedback request or a
    // form.
    pollClosedAt: timestamptz('poll_closed_at'),
    // A poll's deadline: past it, the poll is closed without anyone closing it.
    pollClosesAt: timestamptz('poll_closes_at'),
    // Set on an approval request only.
    approverIds: uuid('approver_ids').array(),
    // Holds an announcement at the top of the feed.
    pinnedAt: timestamptz('pinned_at'),
    // An announcement's headline, and the colour of the banner it sits on.
    title: text(),
    color: text()
  },
  table => [
    index().on(table.spaceId, table.time, table.id),
    index('feed_posts_search_index').using(
      'gin',
      sql`${postSearchText(table.body, table.pollOptions)} gin_trgm_ops`
    ),
    check(
      'feed_posts_one_author',
      sql`${table.authorId} is null or ${table.authorTokenId} is null`
    )
  ]
)

// One per member: a vote again changes it. An approver's decision is a vote
// too, which stays.
export const feedPollVotes = pgTable(
  'feed_poll_votes',
  {
    postId: uuid('post_id')
      .notNull()
      .references(() => feedPosts.id, { onDelete: 'cascade' }),
    userId: uuid('user_id').notNull(),
    // The index of the option in the post's poll options; on a yes/no
    // question 0 is yes, on an approval request 0 approves and 1 rejects, on
    // a feedback request it is the rating from 1 to 5, 0 for none, and on an
    // acknowledged announcement it is 0.
    option: integer().notNull(),
    // An approver's, with their decision, or a member's feedback answer.
    comment: text(),
    // A member's response to a form, one answer per field; its option is 0.
    answers: jsonb().$type<FormAnswer[]>(),
    createdAt: timestamptz('created_at').notNull().defaultNow()
  },
  table => [primaryKey({ columns: [table.postId, table.userId] })]
)

// A member's picks on a multiple poll, one per option.
export const feedPollChoices = pgTable(
  'feed_poll_choices',
  {
    postId: uuid('post_id')
      .notNull()
      .references(() => feedPosts.id, { onDelete: 'cascade' }),
    userId: uuid('user_id').notNull(),
    option: integer().notNull(),
    createdAt: timestamptz('created_at').notNull().defaultNow()
  },
  table => [primaryKey({ columns: [table.postId, table.userId, table.option] })]
)

// On a card or a post.
export const feedItemReactions = pgTable(
  'feed_item_reactions',
  {
    itemId: uuid('item_id').notNull(),
    spaceId: uuid('space_id').notNull(),
    userId: uuid('user_id').notNull(),
    key: text().notNull(),
    createdAt: timestamptz('created_at').notNull().defaultNow()
  },
  table => [
    primaryKey({ columns: [table.itemId, table.userId, table.key] }),
    index().on(table.createdAt)
  ]
)

// The time of the newest item a member has seen in a space's feed.
export const feedReads = pgTable(
  'feed_reads',
  {
    spaceId: uuid('space_id').notNull(),
    userId: uuid('user_id').notNull(),
    readAt: timestamptz('read_at').notNull()
  },
  table => [primaryKey({ columns: [table.spaceId, table.userId] })]
)
