ALTER TABLE security_audit_logs
    ADD COLUMN actor_user_id uuid REFERENCES users(id) ON DELETE SET NULL;
CREATE INDEX security_audit_logs_actor_created
    ON security_audit_logs (actor_user_id, created_at DESC);
