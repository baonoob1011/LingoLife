"""Run V6.1 concurrency checks against an explicitly disposable PostgreSQL DB.

Uses only Python's standard library and the PostgreSQL ``psql`` client.
The runner refuses databases whose name does not start with lifelingo_v61_test.
"""

from __future__ import annotations

import argparse
import os
import re
import secrets
import shutil
import subprocess
import sys
import threading
import uuid
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path


SAFE_DATABASE = re.compile(r"^lifelingo_v61_test[a-z0-9_]*$")


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--database", default=os.getenv("V61_PGDATABASE", "lifelingo_v61_test"))
    parser.add_argument("--host", default=os.getenv("V61_PGHOST", "127.0.0.1"))
    parser.add_argument("--port", default=os.getenv("V61_PGPORT", "5432"))
    parser.add_argument("--admin-user", default=os.getenv("V61_PGADMIN", "postgres"))
    parser.add_argument("--app-user", default=os.getenv("V61_PGAPP", "lifelingo_v61_login"))
    parser.add_argument("--psql", default=os.getenv("PSQL", "psql"))
    args = parser.parse_args()

    if not SAFE_DATABASE.fullmatch(args.database):
        parser.error("database must match lifelingo_v61_test[a-z0-9_]*; production names are refused")
    psql = shutil.which(args.psql)
    if psql is None:
        parser.error("psql was not found; install PostgreSQL client tools or pass --psql")

    prefix = [
        psql,
        "-X",
        "-q",
        "-A",
        "-t",
        "-v",
        "ON_ERROR_STOP=1",
        "-h",
        args.host,
        "-p",
        args.port,
        "-d",
        args.database,
    ]
    env = os.environ.copy()

    def run(sql: str, user: str, timeout: int = 20) -> str:
        completed = subprocess.run(
            [*prefix, "-U", user, "-c", sql],
            capture_output=True,
            text=True,
            timeout=timeout,
            check=False,
            env=env,
        )
        if completed.returncode != 0:
            raise RuntimeError(
                f"psql failed for {user}: {completed.stderr.strip()}\nSQL: {sql}"
            )
        return "\n".join(part for part in (completed.stdout.strip(), completed.stderr.strip()) if part)

    def scalar(sql: str, user: str | None = None) -> str:
        return run(sql, user or args.admin_user).splitlines()[-1].strip()

    def parallel(sql_a: str, sql_b: str, user: str) -> tuple[str, str]:
        barrier = threading.Barrier(2)

        def invoke(sql: str) -> str:
            barrier.wait(timeout=10)
            return run(sql, user)

        with ThreadPoolExecutor(max_workers=2) as executor:
            first = executor.submit(invoke, sql_a)
            second = executor.submit(invoke, sql_b)
            return first.result(timeout=25), second.result(timeout=25)

    suffix = uuid.uuid4().hex[:12]
    stamp = f"V61C{suffix}"
    now = "CURRENT_TIMESTAMP"

    # Fixtures are unique per run and remain only in the disposable test DB.
    role_id = scalar(
        f"INSERT INTO npc_roles(role_code,role_name,system_prompt) "
        f"VALUES('{stamp}_ROLE','V6.1 concurrency fixture','Test-only role') RETURNING id;"
    )
    scene_id = scalar("SELECT id FROM scenes WHERE building_id IS NULL ORDER BY id LIMIT 1;")
    npc_id = scalar(
        "INSERT INTO npcs(npc_code,name,model_key,interaction_radius,role_id,scene_id,building_id) "
        f"VALUES('{stamp}_NPC','V6.1 concurrency fixture','test-only',1,{role_id},{scene_id},NULL) "
        "RETURNING id;"
    )

    def create_user(label: str) -> str:
        return scalar(
            "INSERT INTO users(created_at,updated_at,version,cognito_sub,email,status) "
            f"VALUES({now},{now},0,'{stamp}_{label}','{stamp}_{label}@example.invalid','ACTIVE') "
            "RETURNING id;"
        )

    conversation_user = create_user("CONV")
    checkpoint_user = create_user("CHECKPOINT")
    auth_user = create_user("AUTH")
    checkpoint_profile = scalar(
        "INSERT INTO player_profiles(created_at,updated_at,version,user_id,total_xp,preferred_language) "
        f"VALUES({now},{now},0,{checkpoint_user},0,'en-US') RETURNING id;"
    )
    conversation_id = scalar(
        "INSERT INTO npc_conversations(created_at,updated_at,started_at,last_activity_at,npc_id,player_id,status) "
        f"VALUES({now},{now},{now},{now},{npc_id},{conversation_user},'ACTIVE') RETURNING id;"
    )

    category_id = scalar(
        f"INSERT INTO object_categories(code,name) VALUES('{stamp}_CAT','V6.1 fixture') RETURNING id;"
    )
    definition_id = scalar(
        "INSERT INTO object_definitions(code,name,category_id) "
        f"VALUES('{stamp}_DEF','V6.1 fixture',{category_id}) RETURNING id;"
    )

    def create_instance(label: str) -> str:
        return scalar(
            "INSERT INTO object_instances(code,coordinate_space,name,pos_x,pos_y,pos_z,"
            "object_definition_id,scene_id) "
            f"VALUES('{stamp}_{label}','SCENE','V6.1 fixture',0,0,0,{definition_id},{scene_id}) "
            "RETURNING id;"
        )

    state_instance_id = create_instance("STATE")
    hierarchy_a = create_instance("HIER_A")
    hierarchy_b = create_instance("HIER_B")
    state_id = scalar(
        "INSERT INTO object_states(object_instance_id,state_scope,state_payload) "
        f"VALUES({state_instance_id},'SHARED_RUNTIME','{{}}'::jsonb) RETURNING id;"
    )
    checkpoint_id = scalar(
        "INSERT INTO player_checkpoints(created_at,updated_at,version,player_id,scene_id,"
        "position_x,position_y,position_z,rotation_y) "
        f"VALUES({now},{now},0,{checkpoint_profile},{scene_id},0,0,0,0) RETURNING id;"
    )

    session_id = scalar(
        "INSERT INTO auth_sessions(created_at,updated_at,expires_at,last_active_at,user_id) "
        f"VALUES({now},{now},{now} + interval '1 day',{now},{auth_user}) RETURNING id;"
    )
    original_hash = secrets.token_hex(32)
    successor_hash = secrets.token_hex(32)
    token_id = scalar(
        "WITH next_id AS (SELECT nextval('refresh_tokens_id_seq') AS id) "
        "INSERT INTO refresh_tokens(id,created_at,updated_at,issued_at,expires_at,token_family_id,token_hash,session_id) "
        f"SELECT id,{now},{now},{now},{now} + interval '1 day',id,decode('{original_hash}','hex'),{session_id} "
        "FROM next_id RETURNING id;"
    )

    checks: list[tuple[str, str]] = []

    # C1: concurrent opens for the same player/NPC converge to one active row.
    open_sql = (
        "INSERT INTO npc_conversations(created_at,updated_at,started_at,last_activity_at,npc_id,player_id,status) "
        f"VALUES({now},{now},{now},{now},{npc_id},{conversation_user},'ACTIVE') "
        "ON CONFLICT (player_id,npc_id) WHERE status='ACTIVE' DO NOTHING;"
    )
    parallel(open_sql, open_sql, args.app_user)
    c1 = int(
        scalar(
            f"SELECT count(*) FROM npc_conversations WHERE npc_id={npc_id} "
            f"AND player_id={conversation_user} AND status='ACTIVE';"
        )
    )
    checks.append(("C1 active conversation uniqueness", "PASS" if c1 == 1 else f"FAIL count={c1}"))

    # C2: duplicate message requests are serialized and return the same message.
    message_sql = (
        "SELECT message_id,allocated_sequence,was_duplicate FROM append_npc_message(" 
        f"{conversation_id},'PLAYER','concurrent retry','{stamp}_MESSAGE',NULL,NULL,NULL);"
    )
    message_outputs = parallel(message_sql, message_sql, args.app_user)
    c2 = int(
        scalar(
            f"SELECT count(DISTINCT id) FROM npc_messages WHERE conversation_id={conversation_id} "
            f"AND client_message_id='{stamp}_MESSAGE';"
        )
    )
    duplicate_flags = ["|t" in out.lower() for out in message_outputs]
    checks.append(
        ("C2 append message idempotency", "PASS" if c2 == 1 and sum(duplicate_flags) == 1 else f"FAIL rows={c2} results={message_outputs}")
    )

    # C3: the SECURITY DEFINER compare-and-swap accepts one writer only.
    state_sql_a = f"SELECT updated,current_version FROM update_object_state({state_id},0,'{{\"writer\":\"a\"}}',NULL);"
    state_sql_b = f"SELECT updated,current_version FROM update_object_state({state_id},0,'{{\"writer\":\"b\"}}',NULL);"
    state_outputs = parallel(state_sql_a, state_sql_b, args.app_user)
    c3 = sum("t|1" in out.lower() for out in state_outputs)
    checks.append(("C3 object state compare-and-swap", "PASS" if c3 == 1 else f"FAIL results={state_outputs}"))

    # C4: advisory-locked ancestry validation rejects one of two inverse edges.
    cycle_a = (
        "DO $$ BEGIN "
        f"UPDATE object_instances SET parent_instance_id={hierarchy_b},coordinate_space='LOCAL' WHERE id={hierarchy_a}; "
        "RAISE NOTICE 'C4_ACCEPTED'; EXCEPTION WHEN check_violation THEN RAISE NOTICE 'C4_REJECTED'; END $$;"
    )
    cycle_b = (
        "DO $$ BEGIN "
        f"UPDATE object_instances SET parent_instance_id={hierarchy_a},coordinate_space='LOCAL' WHERE id={hierarchy_b}; "
        "RAISE NOTICE 'C4_ACCEPTED'; EXCEPTION WHEN check_violation THEN RAISE NOTICE 'C4_REJECTED'; END $$;"
    )
    cycle_outputs = parallel(cycle_a, cycle_b, args.admin_user)
    c4 = sum("C4_ACCEPTED" in out for out in cycle_outputs) == 1 and sum("C4_REJECTED" in out for out in cycle_outputs) == 1
    checks.append(("C4 hierarchy cycle race", "PASS" if c4 else f"FAIL results={cycle_outputs}"))

    # C5: active NPC shift exclusion rejects overlapping concurrent ranges.
    schedule_a = (
        "DO $$ BEGIN "
        f"INSERT INTO npc_schedules(activity,day_of_week,start_time,end_time,npc_id,role_id,scene_id) "
        f"VALUES('WORKING','MONDAY','23:00','23:20',{npc_id},{role_id},{scene_id}); "
        "RAISE NOTICE 'C5_ACCEPTED'; EXCEPTION WHEN exclusion_violation THEN RAISE NOTICE 'C5_REJECTED'; END $$;"
    )
    schedule_b = (
        "DO $$ BEGIN "
        f"INSERT INTO npc_schedules(activity,day_of_week,start_time,end_time,npc_id,role_id,scene_id) "
        f"VALUES('WORKING','MONDAY','23:10','23:30',{npc_id},{role_id},{scene_id}); "
        "RAISE NOTICE 'C5_ACCEPTED'; EXCEPTION WHEN exclusion_violation THEN RAISE NOTICE 'C5_REJECTED'; END $$;"
    )
    schedule_outputs = parallel(schedule_a, schedule_b, args.admin_user)
    c5 = sum("C5_ACCEPTED" in out for out in schedule_outputs) == 1 and sum("C5_REJECTED" in out for out in schedule_outputs) == 1
    checks.append(("C5 NPC schedule exclusion", "PASS" if c5 else f"FAIL results={schedule_outputs}"))

    # C6: one token rotation wins; replay revokes the session family.
    successor_hash_2 = secrets.token_hex(32)
    rotate_sql = (
        "SELECT rotation_status,successor_token_id FROM rotate_refresh_token(" 
        f"decode('{original_hash}','hex'),decode('{successor_hash_2}','hex'));"
    )
    rotate_outputs = parallel(rotate_sql, rotate_sql, args.app_user)
    c6 = (
        sum("ROTATED|" in out for out in rotate_outputs) == 1
        and sum("REPLAY_REVOKED|" in out for out in rotate_outputs) == 1
        and scalar(f"SELECT count(*) FROM auth_sessions WHERE id={session_id} AND revoked_at IS NOT NULL;") == "1"
    )
    checks.append(("C6 refresh rotation and replay", "PASS" if c6 else f"FAIL results={rotate_outputs}"))

    # C7: two checkpoint writers using the same BaseEntity version have one winner.
    checkpoint_a = (
        f"WITH changed AS (UPDATE player_checkpoints SET position_x=1,version=version+1,updated_at={now} "
        f"WHERE id={checkpoint_id} AND version=0 RETURNING id) SELECT count(*) FROM changed;"
    )
    checkpoint_b = (
        f"WITH changed AS (UPDATE player_checkpoints SET position_x=2,version=version+1,updated_at={now} "
        f"WHERE id={checkpoint_id} AND version=0 RETURNING id) SELECT count(*) FROM changed;"
    )
    checkpoint_outputs = parallel(checkpoint_a, checkpoint_b, args.app_user)
    c7 = sum(out.strip() == "1" for out in checkpoint_outputs) == 1
    checks.append(("C7 checkpoint optimistic version", "PASS" if c7 else f"FAIL results={checkpoint_outputs}"))

    # C9: a child insert races a scene's building move. Exactly one ordering may commit.
    c9_scene = scalar(
        "WITH source AS (SELECT world_id,building_id,scene_type,status,min_x,min_y,min_z,max_x,max_y,max_z "
        "FROM scenes WHERE building_id IS NOT NULL ORDER BY id LIMIT 1) "
        "INSERT INTO scenes(code,name,scene_type,status,min_x,min_y,min_z,max_x,max_y,max_z,world_id,building_id) "
        f"SELECT '{stamp}_SCENE','V6.1 pairing race fixture',scene_type,status,min_x,min_y,min_z,max_x,max_y,max_z,world_id,building_id FROM source "
        "RETURNING id;"
    )
    old_building_id = scalar(f"SELECT building_id FROM scenes WHERE id={c9_scene};")
    new_building_id = scalar(
        f"SELECT id FROM buildings WHERE world_id=(SELECT world_id FROM scenes WHERE id={c9_scene}) "
        f"AND id<>{old_building_id} ORDER BY id LIMIT 1;"
    )
    if not new_building_id:
        checks.append(("C9 scene/building ownership race", "NOT RUN no second building in test world"))
    else:
        scene_update = (
            "DO $$ BEGIN "
            f"UPDATE scenes SET building_id={new_building_id} WHERE id={c9_scene}; "
            "RAISE NOTICE 'C9_ACCEPTED'; EXCEPTION WHEN check_violation THEN RAISE NOTICE 'C9_REJECTED'; END $$;"
        )
        child_insert = (
            "DO $$ BEGIN "
            "INSERT INTO npcs(npc_code,name,model_key,interaction_radius,role_id,scene_id,building_id) "
            f"VALUES('{stamp}_PAIR_NPC','V6.1 pairing fixture','test-only',1,{role_id},{c9_scene},{old_building_id}); "
            "RAISE NOTICE 'C9_ACCEPTED'; EXCEPTION WHEN check_violation THEN RAISE NOTICE 'C9_REJECTED'; END $$;"
        )
        pairing_outputs = parallel(scene_update, child_insert, args.admin_user)
        c9 = sum("C9_ACCEPTED" in out for out in pairing_outputs) == 1 and sum("C9_REJECTED" in out for out in pairing_outputs) == 1
        mismatch_count = scalar(
            f"SELECT count(*) FROM npcs n JOIN scenes s ON s.id=n.scene_id "
            f"WHERE n.scene_id={c9_scene} AND n.building_id IS DISTINCT FROM s.building_id;"
        )
        checks.append(("C9 scene/building ownership race", "PASS" if c9 and mismatch_count == "0" else f"FAIL results={pairing_outputs}, mismatches={mismatch_count}"))

    permissions = scalar(
        "SELECT (NOT has_table_privilege('lifelingo_app','public.npc_messages','INSERT'))::int || '|' || "
        "(NOT has_table_privilege('lifelingo_app','public.npc_learning_objective_progress','UPDATE'))::int || '|' || "
        "(NOT has_table_privilege('lifelingo_app','public.refresh_tokens','SELECT'))::int || '|' || "
        "(NOT has_table_privilege('lifelingo_app','public.object_states','UPDATE'))::int || '|' || "
        "(NOT has_column_privilege('lifelingo_app','public.player_profiles','total_xp','UPDATE'))::int || '|' || "
        "(NOT has_table_privilege('lifelingo_app','public.security_audit_logs','UPDATE'))::int || '|' || "
        "(NOT has_table_privilege('lifelingo_app','public.security_audit_logs','DELETE'))::int || '|' || "
        "(NOT EXISTS (SELECT 1 FROM pg_proc p CROSS JOIN LATERAL aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) acl "
        "WHERE p.oid='public.append_npc_message(bigint,character varying,text,character varying,text,text,text)'::regprocedure "
        "AND acl.grantee=0 AND acl.privilege_type='EXECUTE'))::int || '|' || "
        "has_function_privilege('lifelingo_app','public.append_npc_message(bigint,character varying,text,character varying,text,text,text)','EXECUTE')::int"
    )
    checks.append(("P1 workflow-role least-privilege grants", "PASS" if permissions == "1|1|1|1|1|1|1|1|1" else f"FAIL grants={permissions}"))

    checks.append(("C8 seat/limited-stock races", "BLOCKED schema has no seat reservation, inventory, order, or stock tables"))

    failed = False
    print(f"PostgreSQL {args.host}:{args.port}/{args.database} | fixture suffix={suffix}")
    for name, result in checks:
        print(f"{result:7} {name}")
        failed |= result.startswith("FAIL")
    return 1 if failed else 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except (OSError, RuntimeError, subprocess.TimeoutExpired) as exception:
        print(f"ERROR: {exception}", file=sys.stderr)
        raise SystemExit(2)
