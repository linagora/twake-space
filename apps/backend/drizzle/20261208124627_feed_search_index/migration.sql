CREATE EXTENSION IF NOT EXISTS pg_trgm;--> statement-breakpoint
-- array_to_string is only stable because some element types print by the
-- session's settings; text does not, so an index may call this.
CREATE FUNCTION text_array_lines(text[]) RETURNS text
  LANGUAGE sql IMMUTABLE PARALLEL SAFE
  AS $$ select array_to_string($1, E'\n') $$;--> statement-breakpoint
CREATE INDEX "activity_events_search_index" ON "activity_events" USING gin ((coalesce("content"->'object'->>'title', '') || E'\n' || coalesce("content"->>'preview', '')) gin_trgm_ops) WHERE "space_id" is not null;--> statement-breakpoint
CREATE INDEX "feed_posts_search_index" ON "feed_posts" USING gin (("body" || coalesce(E'\n' || text_array_lines("poll_options"), '')) gin_trgm_ops);