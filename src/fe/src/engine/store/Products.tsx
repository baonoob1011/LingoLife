import { useEffect, useMemo, useState } from "react";
import { useLoader, useFrame, useThree } from "@react-three/fiber";
import {
  Box3,
  Frustum,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  SRGBColorSpace,
  Texture,
  TextureLoader,
  Vector3,
} from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { KTX2Loader } from "three/examples/jsm/loaders/KTX2Loader.js";
import { catalog, zones } from "./layout";
type Product = (typeof catalog)[number];
const root = "/assets/3d/products/";
function configure(loader: GLTFLoader) {
  loader.setMeshoptDecoder(MeshoptDecoder);
}

function geometry(scene: Group, family: string) {
  const obj = scene.getObjectByName(family);
  if (!(obj instanceof Mesh)) throw Error("Missing package " + family);
  return obj.geometry;
}

export function slot(zone: (typeof zones)[number], row: number, col: number) {
  return zone.items[(row * 4 + col) % zone.items.length];
}

function batches(scene: Group, map: Texture, orm: Texture) {
  const group = new Group();
  const mat = new MeshStandardMaterial({
    map,
    metalnessMap: orm,
    roughnessMap: orm,
    metalness: 1,
    roughness: 1,
  });
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader =
      "attribute vec2 labelCell;\n" +
      shader.vertexShader.replace(
        "#include <uv_vertex>",
        `#include <uv_vertex>
vec2 tile=(labelCell+vec2(.012+.976*uv.x,.025+.95*uv.y))/vec2(8.,16.);
vMapUv=tile;
vMetalnessMapUv=tile;
vRoughnessMapUv=tile;`,
      );
  };
  function batch(family: string) {
    const geo = family
      ? geometry(scene, family).clone()
      : new PlaneGeometry().translate(0, 0.5, 0);
    if (!family) {
      const uv = geo.getAttribute("uv");
      for (let i = 0; i < 4; i++)
        uv.setXY(i, 0.35 + 0.3 * uv.getX(i), 1 - uv.getY(i));
    }
    const capacity = family
      ? catalog.filter((p) => p.family === family).length * 24
      : zones.length * 16 * 6;
    const cells = new InstancedBufferAttribute(
      new Float32Array(capacity * 2),
      2,
    );
    geo.setAttribute("labelCell", cells);
    const mesh = new InstancedMesh(geo, mat, capacity);
    mesh.frustumCulled = false; // Shelf bounds are culled before writing instance buffers.
    mesh.count = 0;
    group.add(mesh);
    return { mesh, cells };
  }
  const far = batch("");
  const families = new Map(
    [...new Set(catalog.map((p) => p.family))].map((f) => [f, batch(f)]),
  );
  const all = [far, ...families.values()];
  const shelves = zones.flatMap((zone, i) =>
    (i >= 8 ? [1] : [1, -1]).map((side) => {
      const { x, z, w } = zone;
      const bounds = new Box3(
        new Vector3(x - w / 2, 0, z - 0.6),
        new Vector3(x + w / 2, 2.1, z + 0.6),
      );
      const products = [];
      for (let row = 0; row < 4; row++)
        for (let col = 0; col < 4; col++) {
          const product = slot(zone, row, col);
          const [width, height, depth] = product.dimensions;
          const cx = x + ((col - 1.5) * (w - 0.23)) / 4;
          const copies = Math.min(
            6,
            Math.floor((w - 0.32) / 4 / (width + 0.035)),
          );
          for (let k = 0; k < copies; k++) {
            const px = cx + (k - (copies - 1) / 2) * (width + 0.035);
            const matrix = new Matrix4()
              .makeScale(side * width, height, side * depth)
              .setPosition(px, 0.28 + row * 0.435, z + side * 0.39);
            products.push({
              matrix,
              product,
              batch: families.get(product.family)!,
            });
          }
        }
      return { bounds, z, side, products };
    }),
  );
  function refresh(position: Vector3, frustum: Frustum) {
    for (const { mesh } of all) mesh.count = 0;
    for (const shelf of shelves) {
      if (
        (position.z - shelf.z) * shelf.side < -0.1 ||
        !frustum.intersectsBox(shelf.bounds)
      )
        continue;
      const d = shelf.bounds.distanceToPoint(position);
      for (const entry of shelf.products) {
        const { product, matrix } = entry;
        const { mesh, cells } = d < product.lod.range ? entry.batch : far;
        cells.setXY(mesh.count, product.id % 8, Math.floor(product.id / 8));
        mesh.setMatrixAt(mesh.count++, matrix);
      }
    }
    for (const { mesh, cells } of all) {
      mesh.visible = mesh.count > 0;
      if (mesh.visible) {
        mesh.instanceMatrix.needsUpdate = true;
        cells.needsUpdate = true;
      }
    }
  }
  return {
    group,
    refresh,
    dispose() {
      mat.dispose();
      for (const { mesh } of all) {
        mesh.geometry.dispose();
        mesh.dispose();
      }
    },
  };
}
let atlas: Promise<Texture> | undefined;
export function Products() {
  const gl = useThree((s) => s.gl);
  const model = useLoader(GLTFLoader, catalog[0].asset, configure);
  const orm = useLoader(TextureLoader, root + "coating.png");
  const [map, setMap] = useState<Texture>();
  useEffect(() => {
    atlas ??= (async () => {
      const loader = new KTX2Loader()
        .setTranscoderPath(root + "basis/")
        .setWorkerLimit(1)
        .detectSupport(gl);
      try {
        const tex = await loader.loadAsync(catalog[0].texture);
        tex.colorSpace = SRGBColorSpace;
        return tex;
      } catch {
        const tex = await new TextureLoader().loadAsync(root + "labels.webp");
        tex.colorSpace = SRGBColorSpace;
        tex.flipY = false;
        return tex;
      } finally {
        loader.dispose();
      }
    })();
    void atlas.then(setMap);
  }, [gl]);
  const data = useMemo(() => {
    orm.flipY = false;
    return map ? batches(model.scene, map, orm) : null;
  }, [map, model, orm]);
  useEffect(() => () => data?.dispose(), [data]);
  const view = useMemo(
    () => ({
      matrix: new Matrix4(),
      frustum: new Frustum(),
      last: new Matrix4(),
    }),
    [data],
  );
  useFrame(({ camera }) => {
    if (!data) return;
    camera.updateMatrixWorld();
    view.matrix.multiplyMatrices(
      camera.projectionMatrix,
      camera.matrixWorldInverse,
    );
    if (view.matrix.equals(view.last)) return;
    view.last.copy(view.matrix);
    data.refresh(
      camera.position,
      view.frustum.setFromProjectionMatrix(view.matrix),
    );
  });
  return data ? <primitive object={data.group} dispose={null} /> : null;
}

export function DetailedProduct({
  product,
  yaw,
}: {
  product: Product;
  yaw: number;
}) {
  const model = useLoader(GLTFLoader, product.lod.inspect, configure);
  const label = useLoader(TextureLoader, product.lod.label);
  const shared = useLoader(TextureLoader, root + "coating.png");
  const film = useLoader(TextureLoader, root + "film.png");
  useEffect(
    () => () => {
      label.dispose();
      useLoader.clear(TextureLoader, product.lod.label);
    },
    [label, product],
  );
  const coating = useMemo(() => {
    const copy = shared.clone();
    copy.flipY = false;
    copy.repeat.set(0.122, 0.059);
    copy.offset.set(
      (product.id % 8) / 8 + 0.001,
      Math.floor(product.id / 8) / 16 + 0.001,
    );
    copy.needsUpdate = true;
    return copy;
  }, [shared, product]);
  useEffect(() => () => coating.dispose(), [coating]);
  label.flipY = false;
  label.colorSpace = SRGBColorSpace;
  const [w, h, d] = product.dimensions;
  const scale = 1.51 / Math.max(w, h, d);
  return (
    <group
      rotation={[product.family === "tray" ? 0.76 : 0.18, yaw, 0]}
      scale={scale}
    >
      <mesh
        geometry={geometry(model.scene, product.family)}
        position-y={-h / 2}
        scale={[w, h, d]}
      >
        <meshStandardMaterial
          map={label}
          normalMap={
            ["bag", "bar", "tube", "loaf", "onigiri"].includes(product.family)
              ? film
              : null
          }
          roughnessMap={coating}
          metalnessMap={coating}
          metalness={1}
          transparent={product.family === "bottle"}
          opacity={product.family === "bottle" ? 0.92 : 1}
        />
      </mesh>
    </group>
  );
}
