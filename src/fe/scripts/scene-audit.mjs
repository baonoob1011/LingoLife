// These functions are serialized into the browser by Playwright. Keep them free
// of imports and external closures.
export function installSceneAudit() {
  const scene = window.benchmarkWorld.scene;
  const names = [
    "EuropeanRoyalPark",
    "EuropeanSwanLake",
    "VenetianMarbleBridge",
    "EuropeanParkBotanicals",
    "VersaillesReflectionFountain",
    "RoyalParkGrandGate",
    "RoyalParkMonument",
    "StMapleGrandCathedral",
    "ChurchPrecinctFence",
  ];
  const named = new Set(names);
  const callCounts = { total: 0, other: 0 };
  const previous = [];
  const rootObjects = {};
  for (const name of names) {
    const root = scene.getObjectByName(name);
    if (root) rootObjects[name] = root;
    callCounts[name] = 0;
  }
  const findNearest = (object) => {
    for (let parent = object.parent; parent; parent = parent.parent) {
      if (named.has(parent.name)) return parent.name;
    }
    return "other";
  };
  scene.traverse((object) => {
    if (!object.isMesh) return;
    const group = findNearest(object);
    const original = object.onBeforeRender;
    object.onBeforeRender = function (...args) {
      if (args[2] === window.benchmarkWorld.camera) {
        callCounts.total++;
        callCounts[group]++;
      }
      return original.apply(this, args);
    };
    previous.push([object, original]);
  });
  const groupStats = {};
  for (const [name, root] of Object.entries(rootObjects)) {
    root.updateWorldMatrix(true, true);
    const geometries = new Map();
    const materials = new Map();
    const textures = new Map();
    const bounds = {
      minX: Infinity,
      minY: Infinity,
      minZ: Infinity,
      maxX: -Infinity,
      maxY: -Infinity,
      maxZ: -Infinity,
    };
    const stats = {
      meshes: 0,
      visibleMeshes: 0,
      hiddenMeshes: 0,
      instances: 0,
      vertices: 0,
      triangles: 0,
      multiMaterialMeshes: 0,
      geometryGroups: 0,
      transparentMeshes: 0,
      doubleSidedTransparentMeshes: 0,
      dynamicFlaggedMeshes: 0,
      geometryCount: 0,
      materialCount: 0,
      textureCount: 0,
      geometryBytes: 0,
      instanceBufferBytes: 0,
      estimatedTextureBytes: 0,
      bounds,
    };
    root.traverse((object) => {
      if (!object.isMesh || !object.geometry) return;
      stats.meshes++;
      let visible = object.visible;
      for (
        let parent = object.parent;
        parent && parent !== root.parent;
        parent = parent.parent
      ) {
        if (!parent.visible) visible = false;
      }
      if (visible) stats.visibleMeshes++;
      else stats.hiddenMeshes++;
      const count = object.isInstancedMesh ? object.count : 1;
      if (object.isInstancedMesh) {
        stats.instances += count;
        stats.instanceBufferBytes += object.instanceMatrix.array.byteLength;
      }
      const geo = object.geometry;
      if (Array.isArray(object.material)) stats.multiMaterialMeshes++;
      stats.geometryGroups += geo.groups.length;
      const position = geo.attributes.position;
      stats.vertices += (position?.count ?? 0) * count;
      stats.triangles +=
        (geo.index ? geo.index.count / 3 : (position?.count ?? 0) / 3) * count;
      if (!geometries.has(geo.uuid)) {
        geometries.set(geo.uuid, geo);
        for (const attribute of Object.values(geo.attributes)) {
          stats.geometryBytes += attribute.array?.byteLength ?? 0;
        }
        stats.geometryBytes += geo.index?.array?.byteLength ?? 0;
      }
      let dynamic = false;
      for (
        let parent = object;
        parent && parent !== root.parent;
        parent = parent.parent
      ) {
        if (parent.userData.dynamic) dynamic = true;
      }
      if (dynamic) stats.dynamicFlaggedMeshes++;
      for (const mat of Array.isArray(object.material)
        ? object.material
        : [object.material]) {
        if (!mat) continue;
        if (mat.transparent) {
          stats.transparentMeshes++;
          if (mat.side === 2 && !mat.forceSinglePass) {
            stats.doubleSidedTransparentMeshes++;
          }
        }
        materials.set(mat.uuid, mat);
        for (const value of Object.values(mat)) {
          if (value?.isTexture) textures.set(value.uuid, value);
        }
      }
      if (!geo.boundingBox) geo.computeBoundingBox();
      if (object.isInstancedMesh && !object.boundingBox)
        object.computeBoundingBox();
      const box = object.isInstancedMesh ? object.boundingBox : geo.boundingBox;
      if (!box) return;
      const matrix = object.matrixWorld.elements;
      for (const x of [box.min.x, box.max.x]) {
        for (const y of [box.min.y, box.max.y]) {
          for (const z of [box.min.z, box.max.z]) {
            const wx =
              matrix[0] * x + matrix[4] * y + matrix[8] * z + matrix[12];
            const wy =
              matrix[1] * x + matrix[5] * y + matrix[9] * z + matrix[13];
            const wz =
              matrix[2] * x + matrix[6] * y + matrix[10] * z + matrix[14];
            bounds.minX = Math.min(bounds.minX, wx);
            bounds.minY = Math.min(bounds.minY, wy);
            bounds.minZ = Math.min(bounds.minZ, wz);
            bounds.maxX = Math.max(bounds.maxX, wx);
            bounds.maxY = Math.max(bounds.maxY, wy);
            bounds.maxZ = Math.max(bounds.maxZ, wz);
          }
        }
      }
    });
    stats.geometryCount = geometries.size;
    stats.materialCount = materials.size;
    stats.textureCount = textures.size;
    for (const texture of textures.values()) {
      const image = texture.image;
      if (image?.width && image?.height) {
        stats.estimatedTextureBytes += image.width * image.height * 4;
      }
    }
    groupStats[name] = stats;
  }
  window.benchmarkAudit = {
    startedAt: performance.now(),
    calls: callCounts,
    groups: groupStats,
    restore: () => {
      for (const [object, callback] of previous)
        object.onBeforeRender = callback;
    },
  };
}

export function finishSceneAudit() {
  const audit = window.benchmarkAudit;
  if (!audit) return null;
  audit.restore();
  return {
    startedAt: audit.startedAt,
    calls: audit.calls,
    groups: audit.groups,
  };
}
