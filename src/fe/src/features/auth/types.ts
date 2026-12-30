export interface TokenResponse {
  accessToken: string;

  tokenType: string;

  expiresIn: number;
}

export interface RegisterResponse {
  email: string;

  verificationRequired: boolean;

  message: string;
}

export interface AvatarDto {
  id: number;

  code: string;

  name: string;

  description: string | null;

  modelUrl: string;

  thumbnailUrl: string | null;
}

export interface PlayerProfileDto {
  id: number;

  userId: number;

  characterName: string;

  englishLevel: "A1" | "A2" | "B1" | "B2" | "C1" | "C2";

  totalXp: number;

  preferredLanguage: string;

  avatar: AvatarDto | null;

  characterConfigured?: boolean;
}

export interface PlayerSettingsDto {
  masterVolume: number;

  musicVolume: number;

  soundVolume: number;

  voiceVolume: number;

  mouseSensitivity: number;

  subtitlesEnabled: boolean;

  interfaceLanguage: string;
}

export interface PlayerCheckpointDto {
  id: number;

  playerId: number;

  sceneId: number;

  sceneCode: string;

  positionX: number;

  positionY: number;

  positionZ: number;

  rotationY: number;

  updatedAt: string;

  version: number;
}

export interface PlayerBootstrapDto {
  userId: number;

  email: string;

  displayName: string;

  roles: string[];

  permissions: string[];

  profile: PlayerProfileDto;

  settings: PlayerSettingsDto;

  checkpoint: PlayerCheckpointDto;
}

export type CosmeticSlot = "HAIR" | "TOP" | "BOTTOM" | "SHOES" | "ACCESSORY";

export interface CosmeticItemDto {
  id: number;

  code: string;

  name: string;

  slot: CosmeticSlot;

  assetKey: string;
}

export interface CharacterEquipmentDto {
  slot: CosmeticSlot;

  item: CosmeticItemDto;
}

export interface PlayerCharacterDto {
  id: number | null;

  displayName: string;

  modelKey: "MALE" | "FEMALE";

  skinColor: string;

  eyeColor: string;

  avatar?: AvatarDto | null;

  equipment: CharacterEquipmentDto[];
}

export interface SavePlayerCharacterPayload {
  displayName: string;

  modelKey: "MALE" | "FEMALE";

  skinColor: string;

  eyeColor: string;

  equipmentCodes: Partial<Record<CosmeticSlot, string>>;

  avatarId?: number | null;
}

export type { WorldEnterDto } from "../../contracts/world";
