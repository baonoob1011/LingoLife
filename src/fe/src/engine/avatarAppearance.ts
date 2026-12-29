import {
  BoxGeometry,
  Color,
  Group,
  Mesh,
  MeshStandardMaterial,
  type Object3D,
  type SkinnedMesh,
  SphereGeometry,
} from "three";
import type { CosmeticSlot, PlayerCharacterDto } from "../features/auth/types";
import { getAvatarVisual } from "../features/auth/config/avatarCatalog";

export interface AppliedAvatarResources {
  dispose: () => void;
}

export interface ParsedCosmeticAsset {
  kind: string;
  style: string;
  color: string;
}

// Vertex colors in resident.glb identify its outfit and face regions.
// Keep these values in sync with the exported model's COLOR_0 palette.
const RESIDENT_PALETTE = {
  shirt: [0.974, 0.19, 0.038],
  hair: [0.037, 0.016, 0.032],
  pants: [0.018, 0.053, 0.122],
  skin: [0.723, 0.298, 0.114],
  shoes: [1, 0.899, 0.694],
  eyes: [0.255, 0.043, 0.037],
} as const;

function matchesResidentColor(
  r: number,
  g: number,
  b: number,
  target: readonly [number, number, number],
): boolean {
  const tolerance = 0.01;
  return (
    Math.abs(r - target[0]) < tolerance &&
    Math.abs(g - target[1]) < tolerance &&
    Math.abs(b - target[2]) < tolerance
  );
}

export function parseCosmeticAssetKey(
  assetKey?: string | null,
): ParsedCosmeticAsset {
  if (!assetKey) return { kind: "", style: "", color: "" };
  const [kind = "", style = "", color = ""] = assetKey.split(":");
  return { kind, style, color };
}

function findEquipped(
  character: PlayerCharacterDto | null | undefined,
  slot: CosmeticSlot,
): ParsedCosmeticAsset | null {
  const eq = character?.equipment?.find((e) => e.slot === slot);
  if (!eq?.item?.assetKey) return null;
  return parseCosmeticAssetKey(eq.item.assetKey);
}

/**
 * Customizes a cloned resident.glb SkinnedMesh with saved PlayerCharacter
 * gender, skin color, hair style/color, outfit colors, and face accessories.
 */
export function applyAvatarAppearance(
  scene: Object3D,
  mesh: SkinnedMesh,
  avatarCode: string,
  character?: PlayerCharacterDto | null,
): AppliedAvatarResources {
  const fallback = getAvatarVisual(avatarCode);
  const hairItem = findEquipped(character, "HAIR");
  const topItem = findEquipped(character, "TOP");
  const bottomItem = findEquipped(character, "BOTTOM");
  const shoesItem = findEquipped(character, "SHOES");
  const accItem = findEquipped(character, "ACCESSORY");

  const isFemale = character
    ? character.modelKey === "FEMALE"
    : fallback.gender === "female";
  const hairStyle = hairItem?.style || fallback.hairStyle;
  const hairColor =
    hairItem?.color && hairItem.color.startsWith("#")
      ? hairItem.color
      : fallback.hairColor;
  const shirtColor =
    topItem?.color && topItem.color.startsWith("#")
      ? topItem.color
      : fallback.shirtColor;
  const pantsColor =
    bottomItem?.color && bottomItem.color.startsWith("#")
      ? bottomItem.color
      : fallback.pantsColor;
  const shoesColor =
    shoesItem?.color && shoesItem.color.startsWith("#")
      ? shoesItem.color
      : "#f1f5f9";
  const skinColor = character?.skinColor || fallback.skinColor;
  const eyeColor = character?.eyeColor || "#634e34";
  const accentColor =
    accItem?.color && accItem.color.startsWith("#")
      ? accItem.color
      : fallback.accentColor;

  const geometries: Array<{ dispose: () => void }> = [];
  const materials: Array<{ dispose: () => void }> = [];

  const colorAttr = mesh.geometry.getAttribute("color");
  if (colorAttr) {
    const shirt = new Color(shirtColor);
    const hair = new Color(hairColor);
    const skin = new Color(skinColor);
    const pants = new Color(pantsColor);
    const shoes = new Color(shoesColor);
    const eyes = new Color(eyeColor);
    for (let i = 0; i < colorAttr.count; i++) {
      const r = colorAttr.getX(i);
      const g = colorAttr.getY(i);
      const b = colorAttr.getZ(i);
      if (matchesResidentColor(r, g, b, RESIDENT_PALETTE.shirt)) {
        colorAttr.setXYZ(i, shirt.r, shirt.g, shirt.b);
      } else if (matchesResidentColor(r, g, b, RESIDENT_PALETTE.hair)) {
        colorAttr.setXYZ(i, hair.r, hair.g, hair.b);
      } else if (matchesResidentColor(r, g, b, RESIDENT_PALETTE.pants)) {
        colorAttr.setXYZ(i, pants.r, pants.g, pants.b);
      } else if (matchesResidentColor(r, g, b, RESIDENT_PALETTE.skin)) {
        colorAttr.setXYZ(i, skin.r, skin.g, skin.b);
      } else if (matchesResidentColor(r, g, b, RESIDENT_PALETTE.shoes)) {
        colorAttr.setXYZ(i, shoes.r, shoes.g, shoes.b);
      } else if (matchesResidentColor(r, g, b, RESIDENT_PALETTE.eyes)) {
        colorAttr.setXYZ(i, eyes.r, eyes.g, eyes.b);
      }
    }
    colorAttr.needsUpdate = true;
  }

  // Distinct silhouette proportions for male vs female
  if (isFemale) {
    scene.scale.set(0.81, 0.83, 0.81);
  } else {
    scene.scale.setScalar(0.86);
  }

  const headBone = scene.getObjectByName("Head");
  if (headBone) {
    const hairGroup = new Group();
    hairGroup.name = "AvatarHairAccessory";

    const hairMat = new MeshStandardMaterial({
      color: hairColor,
      roughness: 0.78,
      metalness: 0.05,
    });
    materials.push(hairMat);

    const accentMat = new MeshStandardMaterial({
      color: accentColor,
      roughness: 0.4,
      metalness: 0.15,
    });
    materials.push(accentMat);

    if (hairStyle === "long") {
      const backGeo = new BoxGeometry(0.32, 0.42, 0.12);
      geometries.push(backGeo);
      const backMesh = new Mesh(backGeo, hairMat);
      backMesh.position.set(0, 0.04, -0.15);
      hairGroup.add(backMesh);

      const sideGeo = new BoxGeometry(0.07, 0.34, 0.16);
      geometries.push(sideGeo);
      const leftLock = new Mesh(sideGeo, hairMat);
      leftLock.position.set(-0.16, 0.06, -0.02);
      const rightLock = new Mesh(sideGeo, hairMat);
      rightLock.position.set(0.16, 0.06, -0.02);
      hairGroup.add(leftLock, rightLock);
    } else if (hairStyle === "ponytail") {
      const tailGeo = new SphereGeometry(0.12, 8, 8);
      tailGeo.scale(0.85, 1.85, 0.85);
      geometries.push(tailGeo);
      const tailMesh = new Mesh(tailGeo, hairMat);
      tailMesh.position.set(0, 0.12, -0.22);
      tailMesh.rotation.x = 0.32;
      hairGroup.add(tailMesh);

      const bandGeo = new SphereGeometry(0.055, 8, 6);
      geometries.push(bandGeo);
      const bandMesh = new Mesh(bandGeo, accentMat);
      bandMesh.position.set(0, 0.24, -0.17);
      hairGroup.add(bandMesh);
    } else if (hairStyle === "bob") {
      const bobGeo = new BoxGeometry(0.34, 0.24, 0.16);
      geometries.push(bobGeo);
      const bobMesh = new Mesh(bobGeo, hairMat);
      bobMesh.position.set(0, 0.12, -0.13);
      hairGroup.add(bobMesh);
    } else if (hairStyle === "quiff") {
      const quiffGeo = new BoxGeometry(0.24, 0.09, 0.22);
      geometries.push(quiffGeo);
      const quiffMesh = new Mesh(quiffGeo, hairMat);
      quiffMesh.position.set(0, 0.36, 0.05);
      quiffMesh.rotation.x = -0.18;
      hairGroup.add(quiffMesh);
    } else if (hairStyle === "spiky") {
      const spikeGeo = new BoxGeometry(0.08, 0.11, 0.08);
      geometries.push(spikeGeo);
      for (const sx of [-0.08, 0, 0.08]) {
        const spike = new Mesh(spikeGeo, hairMat);
        spike.position.set(sx, 0.37, 0.02);
        spike.rotation.z = sx * 1.4;
        hairGroup.add(spike);
      }
    }

    // Face accessories (glasses, sunglasses, headband)
    if (accItem?.style === "glasses" || accItem?.style === "sunglasses") {
      const lensMat = new MeshStandardMaterial({
        color: accItem.style === "sunglasses" ? "#0f172a" : "#93c5fd",
        roughness: 0.2,
        metalness: 0.35,
        transparent: accItem.style === "glasses",
        opacity: accItem.style === "glasses" ? 0.55 : 0.95,
      });
      materials.push(lensMat);
      const lensGeo = new BoxGeometry(0.11, 0.065, 0.025);
      geometries.push(lensGeo);
      const leftLens = new Mesh(lensGeo, lensMat);
      leftLens.position.set(-0.075, 0.18, 0.175);
      const rightLens = new Mesh(lensGeo, lensMat);
      rightLens.position.set(0.075, 0.18, 0.175);
      const bridgeGeo = new BoxGeometry(0.05, 0.018, 0.02);
      geometries.push(bridgeGeo);
      const bridge = new Mesh(bridgeGeo, accentMat);
      bridge.position.set(0, 0.185, 0.175);
      hairGroup.add(leftLens, rightLens, bridge);
    } else if (accItem?.style === "headband") {
      const bandGeo = new BoxGeometry(0.33, 0.038, 0.055);
      geometries.push(bandGeo);
      const bandMesh = new Mesh(bandGeo, accentMat);
      bandMesh.position.set(0, 0.33, 0.02);
      hairGroup.add(bandMesh);
    }

    if (hairGroup.children.length > 0) {
      headBone.add(hairGroup);
    }
  }

  return {
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
