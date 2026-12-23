import { NodeIO } from "@gltf-transform/core";
import { EXTMeshoptCompression } from "@gltf-transform/extensions";
import { MeshoptEncoder, MeshoptDecoder } from "meshoptimizer";
import { join } from "node:path";
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]);
const io = new NodeIO()
  .registerExtensions([EXTMeshoptCompression])
  .registerDependencies({
    "meshopt.encoder": MeshoptEncoder,
    "meshopt.decoder": MeshoptDecoder,
  });
for (const level of ["shelf", "inspect"]) {
  const doc = await io.read(level + ".glb");
  doc
    .createExtension(EXTMeshoptCompression)
    .setRequired(true)
    .setEncoderOptions({
      method: EXTMeshoptCompression.EncoderMethod.QUANTIZE,
    });
  const path = join(process.argv[2], level + ".glb");
  await io.write(path, doc);
  const roundtrip = await io.read(path);
  console.log(
    roundtrip
      .getRoot()
      .listNodes()
      .map((n) => n.getName())
      .join(","),
  );
}
