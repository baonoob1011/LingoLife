-- PostgreSQL constraints for reusable interiors. Statements use @@ separators.
-- Serialize hierarchy changes within a scene and reject indirect parent cycles.
CREATE OR REPLACE FUNCTION fn_guard_object_instances_acyclic()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
    has_cycle boolean;
BEGIN
    IF NEW.parent_instance_id IS NULL THEN
        RETURN NEW;
    END IF;
    PERFORM pg_advisory_xact_lock(71001, (NEW.scene_id % 2147483647)::integer);
    WITH RECURSIVE ancestors AS (
        SELECT id, parent_instance_id FROM object_instances WHERE id = NEW.parent_instance_id
        UNION
        SELECT i.id, i.parent_instance_id FROM object_instances i
        JOIN ancestors a ON i.id = a.parent_instance_id
    )
    SELECT EXISTS (SELECT 1 FROM ancestors WHERE id = NEW.id) INTO has_cycle;
    IF has_cycle OR NEW.parent_instance_id = NEW.id THEN
        RAISE EXCEPTION 'Object instance hierarchy contains a cycle' USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
END;
$$@@
DROP TRIGGER IF EXISTS trg_object_instances_acyclic ON object_instances@@
CREATE TRIGGER trg_object_instances_acyclic
    BEFORE INSERT OR UPDATE OF parent_instance_id, scene_id ON object_instances
    FOR EACH ROW EXECUTE FUNCTION fn_guard_object_instances_acyclic()@@

-- Interior layout constraints. Composite keys keep zones and parents in the same scene.
CREATE UNIQUE INDEX IF NOT EXISTS uk_buildings_id_world ON buildings (id, world_id)@@
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_scene_building_world') THEN
        ALTER TABLE scenes ADD CONSTRAINT fk_scene_building_world
            FOREIGN KEY (building_id, world_id) REFERENCES buildings (id, world_id);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_scene_floor_requires_building') THEN
        ALTER TABLE scenes ADD CONSTRAINT chk_scene_floor_requires_building
            CHECK (floor_id IS NULL OR building_id IS NOT NULL);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_scene_floor_building') THEN
        ALTER TABLE scenes ADD CONSTRAINT fk_scene_floor_building
            FOREIGN KEY (floor_id, building_id) REFERENCES building_floors (id, building_id);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_object_zone_scene') THEN
        ALTER TABLE object_instances ADD CONSTRAINT fk_object_zone_scene
            FOREIGN KEY (scene_zone_id, scene_id) REFERENCES scene_zones (id, scene_id);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_object_parent_scene') THEN
        ALTER TABLE object_instances ADD CONSTRAINT fk_object_parent_scene
            FOREIGN KEY (parent_instance_id, scene_id) REFERENCES object_instances (id, scene_id);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_interior_object_transform') THEN
        ALTER TABLE object_instances ADD CONSTRAINT chk_interior_object_transform CHECK (
            abs(pos_x) < 'Infinity'::float8 AND abs(pos_y) < 'Infinity'::float8 AND abs(pos_z) < 'Infinity'::float8
            AND abs(rot_x) < 'Infinity'::float8 AND abs(rot_y) < 'Infinity'::float8 AND abs(rot_z) < 'Infinity'::float8
            AND scale_x > 0 AND scale_x < 'Infinity'::float8
            AND scale_y > 0 AND scale_y < 'Infinity'::float8
            AND scale_z > 0 AND scale_z < 'Infinity'::float8
            AND (parent_instance_id IS NULL AND coordinate_space IN ('SCENE', 'WORLD')
                OR parent_instance_id IS NOT NULL AND coordinate_space = 'LOCAL')
            AND parent_instance_id IS DISTINCT FROM id);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_interior_zone_bounds') THEN
        ALTER TABLE scene_zones ADD CONSTRAINT chk_interior_zone_bounds CHECK (
            min_x < max_x AND min_y < max_y AND min_z < max_z
            AND abs(min_x) < 'Infinity'::float8 AND abs(max_x) < 'Infinity'::float8
            AND abs(min_y) < 'Infinity'::float8 AND abs(max_y) < 'Infinity'::float8
            AND abs(min_z) < 'Infinity'::float8 AND abs(max_z) < 'Infinity'::float8);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_interior_floor_height') THEN
        ALTER TABLE building_floors ADD CONSTRAINT chk_interior_floor_height CHECK (
            ceiling_height > 0 AND ceiling_height < 'Infinity'::float8
            AND abs(elevation_y) < 'Infinity'::float8);
    END IF;
END
$$@@
