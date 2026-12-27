-- V6 concurrency test plan and psql snippets.
-- Prerequisite: disposable PostgreSQL database populated by V6_seed.sql and
-- minimum user/NPC/session fixtures. Run SESSION A and B in separate psql clients.
-- Current environment result: NOT RUN (Docker daemon/psql client unavailable).
\set ON_ERROR_STOP on

-- C1 — One active conversation per player/NPC.
-- Run this same insert at once in A and B with matching player_id/npc_id and a
-- unique test code/fixture. Exactly one row should exist afterwards. The
-- partial unique index uk_npc_conversations_one_active is the final arbiter.
-- Backend must read/return the winner after ON CONFLICT / unique violation.
-- INSERT INTO npc_conversations (...)
-- VALUES (..., :npc_id, :player_id, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, 'ACTIVE')
-- ON CONFLICT (player_id, npc_id) WHERE status = 'ACTIVE' DO NOTHING;

-- C2 — Message append and client retry.
-- A and B choose the same ACTIVE conversation and call the existing function
-- with the SAME client_message_id. FOR UPDATE serializes next_sequence_number;
-- the second call must report was_duplicate=true and return the same message id.
--
-- SELECT id AS conversation_id FROM npc_conversations
-- WHERE status = 'ACTIVE' ORDER BY id LIMIT 1 \gset
-- SELECT * FROM append_npc_message(:conversation_id, 'PLAYER', 'V6 concurrent test',
--   'v6-concurrent-same-client-id', NULL, NULL, NULL);
--
-- A and B must start concurrently. Verify one npc_messages row for
-- (conversation_id, client_message_id) and no duplicate sequence number.
-- V5 grants direct DML on these tables to lifelingo_app, so callers that bypass
-- append_npc_message can still violate the intended allocation workflow.

-- C3 — Shared object state / compare-and-swap.
-- A and B read the same id and version, then both execute the following UPDATE.
-- Exactly one command may affect one row; the other must report 0 and reload.
-- Replace :id/:version/:payload with values from the disposable fixture.
-- UPDATE object_states
-- SET state_payload = :payload::jsonb, version = version + 1,
--     updated_at = CURRENT_TIMESTAMP
-- WHERE id = :id AND version = :version;
-- The unique partial indexes prevent duplicate rows by scope/owner. The
-- lifelingo_app broad UPDATE grant currently means SQL can bypass app policy.

-- C4 — Hierarchy cycle race.
-- In two sessions, create A->B and B->A concurrently in one scene. V6 retains
-- the advisory transaction lock in fn_guard_object_instances_acyclic and the
-- composite same-scene parent FK. Exactly one mutation must fail with 23514;
-- neither commit may leave a cycle. Repeat for object_categories. Also test a
-- parent move between scenes while children exist; FK and service transaction
-- must reject inconsistent descendants. Do not use MAX(id)+1.

-- C5 — NPC schedule overlap race.
-- In two sessions insert overlapping active time ranges for one npc/day. The
-- GiST exclusion constraint excl_npc_schedules_no_overlap must accept one and
-- reject the other with SQLSTATE 23P01. Test adjacent [start,end) shifts pass.

-- C6 — Refresh-token rotation and replay.
-- Two sessions rotate the same current active token. Backend must lock the
-- token/session row and atomically consume old + insert successor. Partial
-- unique refresh_tokens_one_active must permit at most one successor. Replay
-- must revoke the token family or follow the documented security policy; V5
-- schema has no complete rotation function, so service behavior is mandatory.

-- C7 — Checkpoint optimistic update.
-- Two writers update a player checkpoint with the same BaseEntity version.
-- One update succeeds; stale writer receives an optimistic-lock conflict and
-- cannot overwrite the newer scene/spawn. Player position remains ephemeral;
-- checkpoint writes occur only on an approved save/checkpoint boundary.

-- C8 — Seat and limited inventory.
-- Seats are shared runtime state and no seat reservation table exists in V5/V6.
-- For 10–20 players, claim/release should be serialized by the authoritative
-- multiplayer runtime or a dedicated atomic seat-state command; do not write a
-- PostgreSQL row every frame. No inventory/stock table exists either. A limited
-- stock purchase test is blocked until stock, order, idempotency and refund
-- semantics are approved. Do not infer stock from catalog availability.

-- Test result ledger (fill only after a real two-session run):
-- C1 NOT RUN | C2 NOT RUN | C3 NOT RUN | C4 NOT RUN | C5 NOT RUN
-- C6 NOT RUN | C7 NOT RUN | C8 NOT APPLICABLE/BLOCKED | C9 NOT RUN

-- C9 — Nullable NPC/waypoint building ownership and scene move (V6 trigger).
-- Race an NPC/waypoint insert or building_id update against an update of the
-- same scene.building_id. Exactly one valid ownership ordering may commit; the
-- final state must satisfy child.building_id IS NOT DISTINCT FROM
-- scene.building_id. Repeat with null (outdoor) and non-null (interior) values.
-- The V6 trigger uses a row lock; this test must confirm there is no stale-snapshot
-- gap or deadlock. Result: NOT RUN until disposable PostgreSQL is available.
