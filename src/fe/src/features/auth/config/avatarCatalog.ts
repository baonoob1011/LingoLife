export type AvatarGender = "male" | "female";

export type AvatarHairStyle =
  "short" | "quiff" | "spiky" | "long" | "bob" | "ponytail";

export interface AvatarVisualSpec {
  code: string;
  gender: AvatarGender;
  genderLabel: string;
  hairStyle: AvatarHairStyle;
  shirtColor: string;
  pantsColor: string;
  hairColor: string;
  skinColor: string;
  accentColor: string;
}

export const AVATAR_VISUALS: Record<string, AvatarVisualSpec> = {
  EXPLORER_CLASSIC: {
    code: "EXPLORER_CLASSIC",
    gender: "male",
    genderLabel: "Nam",
    hairStyle: "short",
    shirtColor: "#ef7141",
    pantsColor: "#26344a",
    hairColor: "#2b211b",
    skinColor: "#f0be96",
    accentColor: "#f59e0b",
  },
  MAPLE_BARISTA: {
    code: "MAPLE_BARISTA",
    gender: "male",
    genderLabel: "Nam",
    hairStyle: "quiff",
    shirtColor: "#8b5a3c",
    pantsColor: "#2c2a29",
    hairColor: "#4b2e1e",
    skinColor: "#ecc09b",
    accentColor: "#d97706",
  },
  CITY_STUDENT: {
    code: "CITY_STUDENT",
    gender: "male",
    genderLabel: "Nam",
    hairStyle: "spiky",
    shirtColor: "#3b82f6",
    pantsColor: "#1e293b",
    hairColor: "#18181b",
    skinColor: "#f4c7a3",
    accentColor: "#60a5fa",
  },
  PARK_RUNNER: {
    code: "PARK_RUNNER",
    gender: "male",
    genderLabel: "Nam",
    hairStyle: "short",
    shirtColor: "#10b981",
    pantsColor: "#334155",
    hairColor: "#5c3d2e",
    skinColor: "#e8b38c",
    accentColor: "#34d399",
  },
  CINEMA_BUFF: {
    code: "CINEMA_BUFF",
    gender: "female",
    genderLabel: "Nữ",
    hairStyle: "long",
    shirtColor: "#9333ea",
    pantsColor: "#27272a",
    hairColor: "#2e1f1b",
    skinColor: "#f5c9a8",
    accentColor: "#ec4899",
  },
  GARDEN_ARTIST: {
    code: "GARDEN_ARTIST",
    gender: "female",
    genderLabel: "Nữ",
    hairStyle: "bob",
    shirtColor: "#eab308",
    pantsColor: "#475569",
    hairColor: "#7c3f23",
    skinColor: "#f2c19c",
    accentColor: "#f97316",
  },
  MAPLE_BLOOM: {
    code: "MAPLE_BLOOM",
    gender: "female",
    genderLabel: "Nữ",
    hairStyle: "ponytail",
    shirtColor: "#ec4899",
    pantsColor: "#334155",
    hairColor: "#5b3524",
    skinColor: "#f7ceb0",
    accentColor: "#f472b6",
  },
  CITY_CHIC: {
    code: "CITY_CHIC",
    gender: "female",
    genderLabel: "Nữ",
    hairStyle: "bob",
    shirtColor: "#14b8a6",
    pantsColor: "#1e293b",
    hairColor: "#1c1917",
    skinColor: "#f1c3a0",
    accentColor: "#2dd4bf",
  },
};

export function getAvatarVisual(code?: string | null): AvatarVisualSpec {
  if (code && code in AVATAR_VISUALS) {
    return AVATAR_VISUALS[code];
  }
  return AVATAR_VISUALS.EXPLORER_CLASSIC;
}
