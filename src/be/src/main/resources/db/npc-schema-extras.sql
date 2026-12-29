-- Idempotent constraints and indexes for NPC tables that JPA does not fully express.
CREATE INDEX IF NOT EXISTS idx_npc_knowledge_building_id ON npc_knowledge (building_id)@@
CREATE INDEX IF NOT EXISTS idx_npc_knowledge_npc_id ON npc_knowledge (npc_id)@@
CREATE INDEX IF NOT EXISTS idx_npc_knowledge_role_id ON npc_knowledge (role_id)@@

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conrelid = 'npc_knowledge'::regclass
          AND conname = 'chk_npc_knowledge_priority'
    ) THEN
        ALTER TABLE npc_knowledge
            ADD CONSTRAINT chk_npc_knowledge_priority CHECK (priority >= 0);
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conrelid = 'npc_knowledge'::regclass
          AND conname = 'chk_npc_knowledge_single_owner'
    ) THEN
        ALTER TABLE npc_knowledge
            ADD CONSTRAINT chk_npc_knowledge_single_owner CHECK (
                (CASE WHEN npc_id IS NOT NULL THEN 1 ELSE 0 END)
                + (CASE WHEN role_id IS NOT NULL THEN 1 ELSE 0 END)
                + (CASE WHEN building_id IS NOT NULL THEN 1 ELSE 0 END) = 1
            );
    END IF;
END
$$@@
