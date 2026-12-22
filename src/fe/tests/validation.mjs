import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const load = (path) => JSON.parse(readFileSync("public/assets/3d/" + path));
const world = load("city/index.json");
const { kit, nodes, sites, cells } = world;
const maple = load("worlds/maple.json");
const lots = cells.flatMap((c) => c.lots);
const unique = (ids) => assert.equal(ids.length, new Set(ids).size);
test("graph, cell references, licenses and asset budgets", () => {
  unique(nodes.map((n) => n.id));
  unique(cells.map((c) => c.id));
  unique(lots.map((l) => l.id));
  assert.equal(world.license, "Original LingoLife procedural geometry");
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const queue = new Set([nodes[0].id]);
  for (const id of queue)
    for (const other of byId.get(id).links) {
      assert.ok(byId.get(other)?.links.includes(id));
      queue.add(other);
    }
  assert.equal(nodes.length, queue.size);
  for (const c of cells) {
    assert.ok(c.nodes.every((n) => queue.has(n)));
    for (const [key, x, z, side] of c.props) {
      assert.ok(kit[key] && Number.isFinite(x + z) && Math.abs(side) === 1);
    }
  }
  for (const entry of Object.values(kit)) {
    const b = readFileSync("public" + entry.url);
    assert.equal(b.readUInt32LE(8), b.length);
    const g = JSON.parse(b.toString("utf8", 20, 20 + b.readUInt32LE(12)));
    assert.equal(g.meshes.length, 1);
    const p = g.meshes[0].primitives[0];
    assert.ok(p.attributes.COLOR_0 !== undefined);
    assert.equal(g.accessors[p.indices].count / 3, entry.triangles);
    assert.ok(entry.triangles <= 4000);
  }
});
test("zoning, walls, accessible counters, host spawns and curb clearance", () => {
  unique(sites.map((s) => s.id));
  unique(sites.map((s) => s.scenario));
  unique(sites.map((s) => s.staff));
  for (const c of cells) {
    for (const [i, l] of c.lots.entries()) {
      assert.ok(kit[l.asset] && c.walls[l.collider] && Math.abs(l.side) === 1);
      assert.ok(
        Math.abs(l.x - c.x) + l.width / 2 < 20 &&
          Math.abs(l.z - c.z) >= world.grid.radius + 1.8,
      );
      for (const b of c.lots.slice(i + 1))
        assert.ok(
          Math.abs(b.x - l.x) >= (b.width + l.width) / 2 ||
            Math.abs(b.z - l.z) > 10,
        );
    }
  }
  for (const s of sites) {
    const c = cells.find((c) => c.id === s.cell);
    assert.ok(
      c.lots.some((l) => l.site === s.id) &&
        kit[s.interior] &&
        kit["Host" + s.variant],
    );
    assert.ok(s.description && s.item && s.scenario && s.role && s.price >= 0);
    const [x, z] = s.curb;
    assert.ok(
      Math.abs(z - c.z) > 4 && Math.abs(z - c.z) < 5 && Math.abs(x - c.x) < 15,
    );
    const blocked = (x, z, r) =>
      c.walls.some(
        ([a, b, d, e]) => x > a - r && x < d + r && z > b - r && z < e + r,
      );
    for (let j = 0; j <= 40; j++)
      assert.ok(!blocked(x, z + ((s.desk[1] - z) * j) / 40, 0.29), s.id);
    assert.equal(s.entrance[0], x);
    assert.ok((s.exit[1] - s.entrance[1]) * s.side > 0);
    assert.ok(
      c.walls.filter(
        ([a, b, d, e]) =>
          s.npc[0] > a && s.npc[0] < d && s.npc[1] > b && s.npc[1] < e,
      ).length === 1,
    );
  }
  console.log({
    districts: new Set(cells.map((c) => c.district)).size,
    buildings: lots.length + maple.doors.length,
    sites: sites.length,
    staff: sites.length,
    nodes: nodes.length,
    cells: cells.length,
  });
});

test("all eight retail rows are continuous and retain all addresses", () => {
  const { grid, footprints, surface } = world;
  assert.equal(footprints.length, 35);
  assert.ok(world.size[0] <= 96 && world.size[1] < 96);
  assert.ok(
    surface.filter(([name]) => name.startsWith("Junction")).length ===
      nodes.length,
  );
  let area = 0;
  for (const [i, [, a, b, c, d]] of surface.entries()) {
    area += (c - a) * (d - b);
    for (const [, u, v, g, h] of surface.slice(i + 1))
      assert.ok(
        Math.min(c, g) - Math.max(a, u) <= 1e-5 ||
          Math.min(d, h) - Math.max(b, v) <= 1e-5,
      );
  }
  assert.ok(Math.abs(area - world.size[0] * world.size[1]) < 0.001);
  for (const c of cells)
    for (const t of [-1, 1]) {
      const row = footprints
        .filter((f) => f.cell === c.id && f.side === t)
        .sort((a, b) => a.x - b.x);
      assert.ok(row.length >= 4 && row.length <= 6);
      for (const [i, f] of row.entries()) {
        assert.ok(
          Math.abs(f.x - c.x) + f.width / 2 <=
            grid.width / 2 - grid.radius - 1.8,
        );
        const rearGap = grid.depth / 2 - Math.abs(f.rear - c.z);
        assert.ok(rearGap >= 0 && rearGap <= 0.15);
        if (i) {
          const prev = row[i - 1],
            gap = f.x - prev.x - (f.width + prev.width) / 2;
          assert.ok(gap >= 0 && gap <= 0.3);
        }
      }
    }
});
test("export contains roads only, separate junctions and no duplicated surface tiles", () => {
  const bytes = readFileSync("public/assets/3d/city/Streets.glb");
  const gltf = JSON.parse(
    bytes.toString("utf8", 20, 20 + bytes.readUInt32LE(12)),
  );
  const parts = gltf.nodes.map((n) => n.name.split(".")[0]);
  unique(parts);
  assert.deepEqual(
    parts.sort(),
    [
      "Avenue",
      "Boulevard",
      "Pavement",
      "Kerbs",
      "Paint",
      ...nodes.map((n) => "Junction " + n.id),
    ].sort(),
  );
  assert.ok(maple.chunks.every((c) => !c.assetPath.includes("/districts/")));
  for (const [name, a, b, c, d] of world.surface) {
    if (name === "Pavement") continue;
    for (const f of world.footprints) {
      const left = f.x - f.width / 2,
        right = f.x + f.width / 2;
      assert.ok(
        right <= a ||
          left >= c ||
          Math.max(f.rear, f.z) <= b ||
          Math.min(f.rear, f.z) >= d,
        f.id + " " + name,
      );
    }
  }
});
