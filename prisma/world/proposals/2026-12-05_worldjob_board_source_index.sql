-- PROPOSAL ONLY (QA B 2026-12-05, item 8). Not in migrate.ts, not applied anywhere. Pedro decides; run by hand on the VPS in a
-- quiet window (02:00-05:00 UTC), never 21:45-23:30. MariaDB builds it online (ALGORITHM=INPLACE, LOCK=NONE); on ~7.9 M rows
-- expect several minutes of I/O and ~300-400 MB of index.
--
-- Why: scripts/world-stapply-load.ts closeUnseen() reads
--   WHERE board='stapply' AND source=? AND closedAt IS NULL AND lastSeenAt < ? AND id > ? ORDER BY id LIMIT 1000
-- Today only WorldJob_board_idx(board) serves it: each batch walks stapply rows of every source in id order until it finds
-- 1000 of this source, so a small source (Built In, Oracle) scans millions of other rows per batch. With this index each
-- batch reads exactly its own rows, in id order.
CREATE INDEX `WorldJob_board_source_closedAt_id_idx` ON `WorldJob` (`board`, `source`, `closedAt`, `id`) ALGORITHM=INPLACE LOCK=NONE;

-- Check after:  EXPLAIN SELECT id FROM WorldJob WHERE board='stapply' AND source='builtin' AND closedAt IS NULL
--               AND lastSeenAt < NOW() AND id > '' ORDER BY id LIMIT 1000;   -- key = WorldJob_board_source_closedAt_id_idx
-- Undo:         DROP INDEX `WorldJob_board_source_closedAt_id_idx` ON `WorldJob`;
