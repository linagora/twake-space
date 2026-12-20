# Decisions

Decisions taken on twake-space, oldest first. Append only: a decision that changes gets a new entry that replaces the old one and cites it. Entry format: the `twake-decisions` skill of [linagora/twake-guidelines](https://github.com/linagora/twake-guidelines/blob/main/skills/twake-decisions/SKILL.md).

Categories: UX, UI, Product, Architecture, Infra, Tech.

## 2026-11-24, [Tech] Rslint lints and rs fmt formats, from the root rstack.config.mjs

- Decision: both workspaces lint with `rs lint` and format with `rs fmt` (rstack), reading the root `rstack.config.mjs` through `--config`, as twake-tasks does; ESLint and Prettier are gone, and the rules ESLint ran stay on, the React Compiler, TanStack Query and Vitest ones through their ESLint plugins.
- Decided by: agent, asked by Théo, to be confirmed by the maintainer.
- Why: the frontend lint drops from 18 s to 4 s and the backend one from 8.5 s to 1 s, with the same rules.
- Scope: both; the frontend and @twake-space/backend.

## 2026-11-24, [Architecture] Decisions log at the root for an app

- Decision: The app keeps one `docs/decisions.md` at the repo root for all its workspaces (`apps/backend`, `apps/frontend`); only a library monorepo, whose packages are published on their own, keeps one log per package.
- Decided by: Crash-- (CTO), comment on [linagora/twake-contacts-frontend#688](https://github.com/linagora/twake-contacts-frontend/pull/688), 2026-11-24
- Why: the workspaces of an app ship together as one product, so its decisions belong in one log.
- Scope: the whole repository.

## 2026-12-08, [UX] Chat's call stays in the Chat tab of its own room

- Decision: during a call, Chat's frame stays in its panel when the Chat tab shows the call's room, beside the conversation; on any other tab, page or space, the call floats in its window.
- Decided by: agent, asked by Khaled FERJANI, to be confirmed by the maintainer.
- Why: floating the only Chat frame left the Chat tab blank; on another space's Chat tab, the panel would show a room the address does not name.
- Scope: the frontend.

## 2026-12-08, [UI] A space settings section keeps its header and content in one width

- Decision: each section of the space settings page, header included, is capped at the width of its content (48rem), so a section's action, such as Add members, ends at the right edge of its list; on a narrow screen the action wraps under the section title.
- Decided by: agent, asked by Khaled FERJANI, to be confirmed by the maintainer.
- Why: the header spanned the whole page while the list stopped at 48rem, so Add members floated far from the members it adds to (#639).
- Scope: the frontend.

## 2026-12-08, [UX] A space or space list that fails to load offers Try again

- Decision: when the home, the Archives, the Bin, a space or its settings cannot load, the error alert carries a Try again button that asks the backend again in place; a space that is not found, archived or in the Bin gets no button.
- Decided by: agent, asked by Khaled FERJANI, to be confirmed by the maintainer.
- Why: a failed load left only a reload of the whole app; a space that is gone does not come back by asking again.
- Scope: the frontend.

## 2026-12-08, [UI] A snackbar's secondary action is a text button in the bar's colour

- Decision: in a snackbar with two actions, the main one stays a contained button and the other is a text button with `color="inherit"`, one spacing unit apart; the notification permission bar is the first to follow it.
- Decided by: agent, asked by Khaled FERJANI, to be confirmed by the maintainer.
- Why: twake-mui gives no snackbar action style, and its PointerAlert stories draw an action on a filled surface as an inherit-coloured text button; two contained buttons offered two main choices.
- Scope: the frontend.

## 2026-12-08, [Architecture] Space reads refresh the caller's organization role once a minute

- Decision: `GET /spaces` and `GET /spaces/:id` ask ldap-rest for the caller's organization role at most once a minute per person; only a person's first read, or the first after two idle minutes, waits for the answer, later refreshes run behind the response. The archives, the Bin and every write still read the role live.
- Decided by: agent, asked by Khaled FERJANI, to be confirmed by the maintainer.
- Why: the refresh cost one ldap-rest call and one write transaction on every read, and a slow ldap-rest delayed the home and every space opening; the manage menus can show a role up to a minute old since the writes check it again.
- Scope: @twake-space/backend.

## 2026-12-08, [Tech] The token lookup decides whether to record the token's last use

- Decision: the API token lookup also reads, by the database clock, whether `last_used_at` is over a minute old, and the authenticator sends the UPDATE only then; the UPDATE keeps the same guard for concurrent requests on other replicas, and no per-process cache is kept.
- Decided by: agent, asked by Khaled FERJANI, to be confirmed by the maintainer.
- Why: the UPDATE ran on every token request and changed a row in 0.27% of them, one write round trip per integration request (#627).
- Scope: @twake-space/backend.

## 2026-12-08, [Tech] The feed search reads trigram expression indexes

- Decision: the feed search matches one text per item, an event's title and preview or a post's body and poll options, one per line, and a `pg_trgm` GIN index on that same expression serves it (on `activity_events`, only the events in a space). The backend's database role needs the right to create the `pg_trgm` extension, which a database owner has. Searches of 2 characters, which no trigram serves, still scan the space's items, and the web app keeps searching from 2 characters.
- Decided by: agent, asked by Khaled FERJANI, to be confirmed by the maintainer.
- Why: the search read every card's event JSON and every post of the space, 29.5% of the database time in the load run, and grows with the year of feed the retention keeps (#628). An expression index needs no column to keep in step and no table rewrite at the migration; it only holds writes to the two tables while it builds.
- Scope: @twake-space/backend.

## 2026-12-08, [Tech] The statements every request runs are prepared once

- Decision: the API token lookup and its last use, the revoked session check and a member's read of one space are drizzle prepared statements with placeholders, built once per database; a token restricted to some spaces and the space lists keep the query builder.
- Decided by: agent, asked by Khaled FERJANI, to be confirmed by the maintainer.
- Why: drizzle rebuilt their SQL on every call, 13.9% of the busy event loop and about 40% of the allocations under load (#629); a token's space list changes the SQL text, so it cannot share one statement.
- Scope: @twake-space/backend.

## 2026-12-08, [Tech] The backend logs one access line per request

- Decision: the backend logs a request once, when it completes, with its method, path, status and response time; Fastify's "incoming request" line is gone.
- Decided by: agent, asked by Khaled FERJANI, to be confirmed by the maintainer.
- Why: every pino line runs the telemetry logger's wildcard redaction, which held 12.5% of the backend's allocations under load (#630); the cost is that a request that hangs leaves no line until it ends.
- Scope: @twake-space/backend.

## 2026-12-08, [Tech] The backend's metrics come from @prometheus-io/client

- Decision: the metrics server serves one `@prometheus-io/client` registry, with the Node.js default metrics (event loop lag, GC pauses, heap, handles), a histogram of API requests by route pattern, method and status, and a histogram of ldap-rest calls by method; the two twake-space series stay, read from the same registry.
- Decided by: agent, asked by Khaled FERJANI, to be confirmed by the maintainer.
- Why: a load test could not tell a wait on ldap-rest from CPU work, nor date the event loop stall it measured (#631); `prom-client` is deprecated in favour of `@prometheus-io/client`, its successor under the Prometheus organization.
- Scope: @twake-space/backend.

## 2026-12-08, [UX] On phones a framed app fits under the space header

- Decision: below lg, while a framed app (Calendar, Drive, Mail, Chat, Tasks) shows, the page holds to the screen and the frame takes the room left under the space header; the page no longer scrolls there. The feed and the other tabs still scroll the page as a whole.
- Decided by: swanndesign25 (option 2 on #609).
- Why: the header, the app's controls, its empty state and its create button show as soon as the tab opens, at the cost of less room for the app on every screen.
- Scope: the frontend.

## 2026-12-08, [UI] A phone pins the one line space header once the full one is under its place

- Decision: on a phone, the one line space header (menu, avatar, space name, tab, actions) is pinned as soon as the full header has slid under its place at the top of the screen, on every tab whose page scrolls; a framed app keeps the full header in view instead (see "On phones a framed app fits under the space header"). When the row is too narrow, the space name and the tab name are both cut short with an ellipsis and the actions keep their place. Back to top stays beside Jump to latest above the composer.
- Decided by: agent, asked by Khaled FERJANI, to be confirmed by the maintainer.
- Why: a long tab name like Projects and tasks pushed the actions off the screen (#607).
- Scope: the frontend.

## 2026-12-08, [UX] On a phone the header folds while a framed app has scrolled

- Decision: on a phone, a framed app's tab folds the space's header to its pinned line, the search row included, while the app reports its content scrolled (`twake-embed:scroll`), and unfolds it once the app is back at its top; the frame takes the room. This replaces "a framed app keeps the full header in view" in "A phone pins the one line space header once the full one is under its place". An app that does not report its scroll keeps the full header. Content only a little taller than the frame unfolds again once folded, as the taller frame brings it back to its top; accepted.
- Decided by: Khaled FERJANI.
- Why: the tabs should behave alike when scrolled, and a framed app scrolls inside its frame, where the page cannot see it.
- Scope: the frontend; @linagora/twake-embed.

## 2026-12-08, [Tech] The frontend no longer reads `twake-tasks:path`

- Decision: the frontend reads a frame's path from `twake-embed:path`, or from cozy-external-bridge's `updateHistory`; Tasks' older `twake-tasks:path` message is ignored.
- Decided by: Khaled FERJANI (#660).
- Why: Tasks sends `twake-embed:path` since its frontend 0.2.9 ([linagora/twake-tasks@8a9c1f65](https://github.com/linagora/twake-tasks/commit/8a9c1f65)), and the deployments run 0.2.27 or later.
- Scope: the frontend.

## 2026-12-08, [Tech] The backend's ldap-rest caches share one expiring map

- Decision: the membership check, the role refresh of reads and the Workplace addresses keep their entries in `expiringEntries` (`infra/expiring.ts`), which sweeps expired entries at most once per period; each cache keeps its own lifetime and its handling of a failed lookup. The Workplace addresses are now swept too.
- Decided by: Khaled FERJANI (#659).
- Why: the three caches had each their own copy of the same map and sweep.
- Scope: @twake-space/backend.

## 2026-12-09, [Architecture] An event dated ahead of the clock is rejected

- Decision: the backend rejects an event whose time is more than one minute ahead of its own clock, and sends it to the dead letter queue. A platform event is handled only when it arrives from the exchange it is published on; from any other exchange it is acknowledged and dropped with a warning.
- Decided by: agent, asked by Khaled FERJANI, to be confirmed by the maintainer.
- Why: the copy applies a change only if no later one is recorded for the same object, so an event dated in 2099 held back every removal, from an event, the API or the nightly reconciliation. Shown on dev on 2026-12-09 with a forged `twake.space.member.added`, which also arrived through an exchange that is not `space`.
- Scope: the backend.

## 2026-12-10, [Architecture] Drive makes a card only from its folder digest

- Decision: of Drive's activity types, only `com.twake.drive.folder.changed.v1` makes a feed card. Every other `com.twake.drive.*` type, apart from the drive replies, has no handler and is dropped as unrouted. Space adapts on its side instead of asking Drive to rename its events.
- Decided by: Khaled FERJANI, in a session with the agent, 2026-12-10.
- Why: Drive publishes `com.twake.drive.file.*.v1` and `com.twake.drive.sharing.*.v1` for the Docs side service, with a file record as `data` and no `object`, so the card handler logged each one as a malformed event (Sentry, dev). Space takes Drive activity from the folder digest since [ADR 010](https://github.com/linagora/cozy-stack/blob/a7b1151c607afdd770f4e4d998db71070ba7e49e/docs/adr/010-adr-drive-activity-digest.md).
- Scope: the backend.

## 2026-12-10, [Architecture] The calendar's user activity makes no card

- Decision: a `com.twake.calendar.*` CloudEvent whose `data` has a `path` is the calendar's user activity and has no handler: it is unrouted, before deduplication. Routes now see the event as well as its type. Space tells the two apart by content, as the calendar side service asks, instead of asking it for another type.
- Decided by: Khaled FERJANI, in a session with the agent, 2026-12-10.
- Why: the side service publishes a user activity for every event any user creates, with the same type and routing key as the team calendar's activity, a `data.path` and no `object` ([contract](https://github.com/linagora/twake-calendar-side-service/blob/0334161b6f28d0029c500a75de0529b0a2cd076c/docs/configuration/twake-activity.md)). The card handler logged each one as a malformed event (Sentry, staging). Skipping it before deduplication keeps a `processed_events` row per user event out of the table.
- Scope: the backend.

## 2026-12-11, [UI] The feedback button sits in the platform bar

- Decision: the feedback button is an icon in the platform bar (`FeedbackBarButton` of `@linagora/twake-feedback` 2.0), on every screen size; the draggable floating button is gone. Without a platform bar (no platform named by the SSO, or a tab given the whole page) there is no feedback button, nor while a dialog or a framed app's full page overlay holds the page.
- Decided by: Khaled FERJANI, in a session with the agent, 2026-12-11.
- Why: the floating button sat bottom right over the zoom of an open document, and had to be dragged away to work (user feedback TWAKE-SPACE-3X).
- Scope: the frontend.

## 2026-12-11, [UI] From lg the space's search sits in the platform bar

- Decision: from lg, the search of a space's tab shows in the platform bar, between the app title and the menus, instead of a row of its own above the space's header. Below lg, and with no platform bar, it keeps its row in the page. The space settings page shows no search, as before.
- Decided by: Khaled FERJANI, in a session with the agent, 2026-12-11.
- Why: on a 14 inch laptop the search row took room from the framed app, a document in Drive most of all (user feedback TWAKE-SPACE-3Y).
- Scope: the frontend.

## 2026-12-10, [UX] A meeting held elsewhere opens in a new tab

- Decision: when an app asks for the call window (`twake-embed:pip`) with a link that is not a room of this Meet, or when no Meet is configured, TwakeSpace opens the link in a new tab, as long as it is an `http` or `https` address. A room of this Meet still opens in the call window.
- Decided by: agent, asked by Khaled FERJANI, to be confirmed by the maintainer.
- Why: the app hands the link over and leaves it alone, so a link TwakeSpace dropped made "Join the video conference" do nothing in Calendar ([linagora/twake-calendar-frontend#2236](https://github.com/linagora/twake-calendar-frontend/issues/2236)).
- Scope: the frontend.

## 2026-12-14, [UI] Feedback is an entry of the bar's help menu

- Decision: "Give us feedback" is an entry of the "?" menu of the platform bar (`helpItems` of `@linagora/twake-bar`), under the platform's help center; the feedback icon is gone from the bar. Each click opens a new Sentry form, removed once closed or sent. This replaces the feedback button of 2026-12-11.
- Decided by: Khaled FERJANI, in a session with the agent, 2026-12-14.
- Why: the feedback icon broke the spacing of the bar's icons and sat at the level of the main navigation, while it is a support action ([#674](https://github.com/linagora/twake-space/issues/674)).
- Scope: the frontend.

## 2026-12-20, [Infra] The CI audit step fails only on high and critical findings

- Decision: the check job runs `npm audit --audit-level=high`, so a low or moderate finding no longer fails it; such findings are still fixed by bumping a real dependency when one exists, and reported in the PR otherwise.
- Decided by: Crash-- (CTO), in a session with the agent, 2026-12-20.
- Why: a moderate finding in semver, pulled by `@babel/core` 7, `fastify` and `@typescript-eslint/typescript-estree`, has no published fix in any of them, and failed every PR before its tests ran.
- Scope: the CI check job of the frontend and the backend.

## 2026-12-19, [Tech] The frontend specs run in Chromium, jsdom only for a listed few

- Decision: the frontend specs run in a headless Chromium (Vitest browser mode, Playwright provider, desktop viewport). Only the specs listed in `vitest.config.ts` stay in jsdom, each with the reason it cannot run in a browser yet; a new spec runs in Chromium.
- Decided by: Crash-- (CTO), in a session with the agent, 2026-12-19: "Je m'en fous de la RAM si je gagne en temps total d'exécution. Donc ouais, va dans cette direction sur Space."
- Why: in a measurement on the devbox, 16 component spec files took 13 s in Chromium against 29 s in jsdom 31 and 34 s in jsdom 30, as jsdom rebuilds its environment and reimports the module graph for every file; the cost is twice the memory, which is accepted.
- Scope: the frontend and its CI job.
