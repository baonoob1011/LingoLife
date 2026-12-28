import {
  BookOpen,
  Building2,
  Coffee,
  Compass,
  Film,
  GraduationCap,
  Trees,
  type LucideIcon,
} from "lucide-react";

export interface DioramaSpot {
  id: string;

  label: string;

  context: string;

  cefr: string;

  sampleLine: string;

  icon: LucideIcon;

  positionClass: string;

  delayClass: string;
}

export const DIORAMA_SPOTS: DioramaSpot[] = [
  {
    id: "cafe",
    label: "Coffee Shop",
    context: "Order & chat",
    cefr: "A2–B1",
    sampleLine: "“Could I get an iced oat latte to go, please?”",
    icon: Coffee,
    positionClass: "top-[20%] left-[0%] xl:left-[1%]",
    delayClass: "auth-pin-delay-1",
  },
  {
    id: "library",
    label: "Library",
    context: "Read & study",
    cefr: "B1–B2",
    sampleLine: "“Excuse me, where are the English travel books?”",
    icon: BookOpen,
    positionClass: "top-[8%] right-[11%] xl:right-[13%]",
    delayClass: "auth-pin-delay-2",
  },
  {
    id: "cinema",
    label: "Cinema",
    context: "Book tickets",
    cefr: "A2–B1",
    sampleLine: "“Two middle-row seats for the 7:30 show, please.”",
    icon: Film,
    positionClass: "top-[61%] right-[0%] xl:right-[1%]",
    delayClass: "auth-pin-delay-3",
  },
  {
    id: "park",
    label: "City Park",
    context: "Small talk",
    cefr: "A1–B2",
    sampleLine: "“Lovely evening out here—do you walk by often?”",
    icon: Trees,
    positionClass: "bottom-[6%] left-[3%] xl:left-[5%]",
    delayClass: "auth-pin-delay-4",
  },
];

// Verified platform counts from src/be/src/main/resources/db/buildings.json and PlayerProfileDto.
export const VERIFIED_STATS = [
  { value: "35", label: "Interactive venues", icon: Building2 },
  { value: "4", label: "City districts", icon: Compass },
  { value: "A1–C2", label: "CEFR levels", icon: GraduationCap },
] as const;

export const AVATAR_SWATCH: Record<string, string> = {
  EXPLORER_CLASSIC: "#8B5CF6",
  MAPLE_BARISTA: "#D97706",
  CITY_STUDENT: "#0EA5E9",
  PARK_RUNNER: "#10B981",
  CINEMA_BUFF: "#EC4899",
  GARDEN_ARTIST: "#F59E0B",
};
