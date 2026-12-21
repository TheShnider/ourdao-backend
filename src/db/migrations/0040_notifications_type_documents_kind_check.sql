-- compat: breaking (adds CHECK constraints: a previous release that writes a notifications.type or documents.kind outside the set is now rejected, and rolling back cannot remove them)
-- #726 — notifications.type and documents.kind are closed unions in
-- src/types.ts (NotificationType, ProposalKind) but were bare TEXT with no
-- CHECK, unlike the status columns #73 constrained in migration 0012. A typo
-- in a handler (`'warn'`, `'loans'`) would persist and then fail to match the
-- TypeScript union at read time.
--
-- The value lists are identical to the inline constraints in schema.sql and to
-- NOTIFICATION_TYPES / PROPOSAL_KINDS in src/types.ts;
-- test/status-constraints.test.ts fails if any of the three drift apart.
-- (failed_events.resolution was already constrained by migration 0026.)
--
-- Pre-flight: every notifications.type is written from a NotificationType
-- argument (src/indexer/handlers.ts) and every documents.kind from
-- requireProposalKind(), so existing rows already satisfy these. If a deploy
-- did hit dirty data, ADD CONSTRAINT fails loudly inside migrate()'s
-- per-migration transaction and the boot aborts; the fix is a one-off UPDATE
-- mapping the stray values before re-running, not NOT VALID.

ALTER TABLE notifications
  ADD CONSTRAINT notifications_type_check
  CHECK (type IN ('success', 'error', 'warning', 'info'));

ALTER TABLE documents
  ADD CONSTRAINT documents_kind_check
  CHECK (kind IN ('loan', 'treasury'));
