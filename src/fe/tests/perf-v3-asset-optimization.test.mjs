import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const assets = new URL("../public/assets/3d/previews/", import.meta.url);

const optimizedAssets = [
  {
    source: "cinema-exterior.glb",
    optimized: "cinema-exterior-optimized.glb",
    images: {
      "storefront-sign": { mimeType: "image/png", width: 1024, height: 256 },
      "poster-sprite-fright": {
        mimeType: "image/jpeg",
        width: 512,
        height: 768,
      },
      "poster-sintel": { mimeType: "image/jpeg", width: 512, height: 768 },
    },
  },
  {
    source: "pharmacy-exterior.glb",
    optimized: "pharmacy-exterior-optimized.glb",
    images: {
      "storefront-sign": { mimeType: "image/png", width: 1024, height: 192 },
    },
  },
  {
    source: "pnj-exterior-848d6b0c41ec.glb",
    optimized: "pnj-exterior-optimized.glb",
    images: {
      "storefront-sign": { mimeType: "image/png", width: 1024, height: 256 },
      "gold-poster": { mimeType: "image/jpeg", width: 768, height: 1024 },
      "wedding-poster": { mimeType: "image/jpeg", width: 768, height: 1024 },
    },
  },
  {
    source: "vinmec-exterior-v2.glb",
    optimized: "vinmec-exterior-optimized-v2.glb",
    images: {
      "main-fascia-sign": { mimeType: "image/png", width: 1024, height: 192 },
    },
  },
];

function parseGlb(bytes) {
  assert.equal(bytes.toString("ascii", 0, 4), "glTF");
  assert.equal(bytes.readUInt32LE(4), 2);
  assert.equal(bytes.readUInt32LE(8), bytes.length);

  const chunks = new Map();
  let offset = 12;
  while (offset < bytes.length) {
    const length = bytes.readUInt32LE(offset);
    const type = bytes.readUInt32LE(offset + 4);
    offset += 8;
    chunks.set(type, bytes.subarray(offset, offset + length));
    offset += length;
  }

  const document = JSON.parse(chunks.get(0x4e4f534a).toString("utf8").trim());
  return { document, binary: chunks.get(0x004e4942) };
}

function viewBytes(binary, view) {
  const start = view.byteOffset ?? 0;
  return binary.subarray(start, start + view.byteLength);
}

function imageDimensions(bytes, mimeType) {
  if (mimeType === "image/png") {
    assert.equal(bytes.toString("hex", 0, 8), "89504e470d0a1a0a");
    return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
  }

  assert.equal(mimeType, "image/jpeg");
  assert.equal(bytes.readUInt16BE(0), 0xffd8);
  const startOfFrameMarkers = new Set([
    0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce,
    0xcf,
  ]);
  let offset = 2;
  while (offset < bytes.length) {
    while (bytes[offset] === 0xff) offset += 1;
    const marker = bytes[offset];
    offset += 1;
    if (marker === 0xd9 || marker === 0xda) break;
    const segmentLength = bytes.readUInt16BE(offset);
    if (startOfFrameMarkers.has(marker)) {
      return {
        height: bytes.readUInt16BE(offset + 3),
        width: bytes.readUInt16BE(offset + 5),
      };
    }
    offset += segmentLength;
  }

  assert.fail("JPEG frame dimensions were not found");
}

function comparableDocument(document) {
  const value = structuredClone(document);
  value.buffers = value.buffers.map(
    ({ byteLength: _byteLength, ...rest }) => rest,
  );
  value.bufferViews = value.bufferViews.map(
    ({ byteOffset: _byteOffset, byteLength: _byteLength, ...rest }) => rest,
  );
  value.images = value.images.map(({ mimeType: _mimeType, ...rest }) => rest);
  return value;
}

test("optimized exterior GLBs preserve scene data and reduce asset bytes", () => {
  for (const asset of optimizedAssets) {
    const originalBytes = readFileSync(new URL(asset.source, assets));
    const optimizedBytes = readFileSync(new URL(asset.optimized, assets));
    const original = parseGlb(originalBytes);
    const optimized = parseGlb(optimizedBytes);

    assert.ok(optimizedBytes.length < originalBytes.length, asset.optimized);
    assert.deepEqual(
      comparableDocument(optimized.document),
      comparableDocument(original.document),
      asset.optimized,
    );

    const changedImageViews = new Set();
    for (const [name, expected] of Object.entries(asset.images)) {
      const sourceImage = original.document.images.find(
        (image) => image.name === name,
      );
      const optimizedImage = optimized.document.images.find(
        (image) => image.name === name,
      );
      assert.ok(sourceImage, `${asset.source} is missing ${name}`);
      assert.ok(optimizedImage, `${asset.optimized} is missing ${name}`);
      assert.equal(optimizedImage.mimeType, expected.mimeType);
      const imageBytes = viewBytes(
        optimized.binary,
        optimized.document.bufferViews[optimizedImage.bufferView],
      );
      assert.deepEqual(imageDimensions(imageBytes, optimizedImage.mimeType), {
        width: expected.width,
        height: expected.height,
      });
      assert.ok(
        imageBytes.length <
          viewBytes(
            original.binary,
            original.document.bufferViews[sourceImage.bufferView],
          ).length,
        `${asset.optimized} did not reduce ${name}`,
      );
      changedImageViews.add(optimizedImage.bufferView);
    }

    for (
      let index = 0;
      index < original.document.bufferViews.length;
      index += 1
    ) {
      if (changedImageViews.has(index)) continue;
      assert.deepEqual(
        viewBytes(optimized.binary, optimized.document.bufferViews[index]),
        viewBytes(original.binary, original.document.bufferViews[index]),
        `${asset.optimized} changed non-target bufferView ${index}`,
      );
    }
  }
});
