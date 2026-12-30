import { cn } from "@/lib/utils";
import { getAvatarVisual, type AvatarHairStyle } from "../config/avatarCatalog";

export interface CharacterPortraitProps {
  code?: string | null;
  thumbnailUrl?: string | null;
  alt?: string;
  gender?: "male" | "female";
  hairStyle?: AvatarHairStyle | string;
  hairColor?: string;
  skinColor?: string;
  eyeColor?: string;
  shirtColor?: string;
  accessoryStyle?: string;
  accessoryColor?: string;
  size?: number;
  className?: string;
}

/**
 * Engine-free portrait that renders an authored circular WebP UI Avatar when
 * provided by the database, falling back to a stylized SVG portrait.
 */
export function AvatarPortrait({
  code,
  thumbnailUrl,
  alt,
  gender,
  hairStyle,
  hairColor,
  skinColor,
  eyeColor,
  shirtColor,
  accessoryStyle,
  accessoryColor,
  size = 64,
  className,
}: CharacterPortraitProps) {
  if (thumbnailUrl) {
    return (
      <img
        src={thumbnailUrl}
        alt={alt ?? "Character UI avatar"}
        width={size}
        height={size}
        decoding="async"
        className={cn("shrink-0 rounded-full object-cover", className)}
        style={{ width: size, height: size }}
      />
    );
  }

  const base = getAvatarVisual(code);
  const resolvedGender = gender ?? base.gender;
  const isFemale = resolvedGender === "female";
  const resolvedHairStyle = hairStyle ?? base.hairStyle;
  const resolvedHairColor = hairColor ?? base.hairColor;
  const resolvedSkin = skinColor ?? base.skinColor;
  const resolvedEyes = eyeColor ?? "#2B211B";
  const resolvedShirt = shirtColor ?? base.shirtColor;
  const resolvedAccent = accessoryColor ?? base.accentColor;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect
        width="64"
        height="64"
        rx="16"
        fill={resolvedShirt}
        fillOpacity="0.16"
      />
      <circle cx="32" cy="32" r="24" fill={resolvedAccent} fillOpacity="0.12" />

      {/* Back hair layer */}
      {resolvedHairStyle === "long" && (
        <path
          d="M17 26C17 16 23 11 32 11C41 11 47 16 47 26L49 46C49 49 46 51 43 50L21 50C18 51 15 49 15 46L17 26Z"
          fill={resolvedHairColor}
        />
      )}
      {resolvedHairStyle === "ponytail" && (
        <>
          <ellipse cx="47" cy="27" rx="6" ry="12" fill={resolvedHairColor} />
          <circle cx="44" cy="19" r="3.2" fill={resolvedAccent} />
        </>
      )}
      {resolvedHairStyle === "bob" && (
        <path
          d="M17 26C17 16 23 11 32 11C41 11 47 16 47 26V36C47 39 44 41 41 40H23C20 41 17 39 17 36V26Z"
          fill={resolvedHairColor}
        />
      )}

      {/* Shoulders & outfit */}
      <path
        d={
          isFemale
            ? "M16 60C17 48 23 44 32 44C41 44 47 48 48 60H16Z"
            : "M13 60C14 47 21 43 32 43C43 43 50 47 51 60H13Z"
        }
        fill={resolvedShirt}
      />
      <path
        d={isFemale ? "M26 44L32 50L38 44" : "M25 43L32 49L39 43"}
        stroke="#FFFFFF"
        strokeOpacity="0.45"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Neck & Face */}
      <rect x="28" y="37" width="8" height="8" rx="3" fill={resolvedSkin} />
      <circle cx="32" cy="28" r="12.5" fill={resolvedSkin} />

      {/* Eyes, brows & friendly smile */}
      <circle cx="27.5" cy="28.5" r="1.9" fill={resolvedEyes} />
      <circle cx="36.5" cy="28.5" r="1.9" fill={resolvedEyes} />
      <circle cx="28.1" cy="27.9" r="0.55" fill="#FFFFFF" />
      <circle cx="37.1" cy="27.9" r="0.55" fill="#FFFFFF" />
      {isFemale && (
        <>
          <circle cx="24.2" cy="31.2" r="2" fill="#F472B6" fillOpacity="0.35" />
          <circle cx="39.8" cy="31.2" r="2" fill="#F472B6" fillOpacity="0.35" />
        </>
      )}
      <path
        d="M28.5 33.8C29.8 35.3 34.2 35.3 35.5 33.8"
        stroke="#7C4A33"
        strokeWidth="1.6"
        strokeLinecap="round"
      />

      {/* Front hair */}
      {resolvedHairStyle === "short" && (
        <path
          d="M19 26C19 17 24.5 12 32 12C39.5 12 45 17 45 26C42 21 38 19.5 32 19.5C26 19.5 22 21 19 26Z"
          fill={resolvedHairColor}
        />
      )}
      {resolvedHairStyle === "quiff" && (
        <path
          d="M19 26C19 16 25 10 34 11C41 11.5 46 16.5 45 26C42 21 37 19 30 20C25 20.5 21.5 22.5 19 26Z"
          fill={resolvedHairColor}
        />
      )}
      {resolvedHairStyle === "spiky" && (
        <path
          d="M19 25L21 16L26 18L30 11L35 16L41 12L45 25C41 20.5 36.5 19 32 19C27.5 19 22.5 20.5 19 25Z"
          fill={resolvedHairColor}
        />
      )}
      {(resolvedHairStyle === "long" ||
        resolvedHairStyle === "ponytail" ||
        resolvedHairStyle === "bob") && (
        <path
          d="M19.5 27C19.5 17.5 24.5 12.5 32 12.5C39.5 12.5 44.5 17.5 44.5 27C41 22 36 20 31.5 20.5C27 21 22.5 22.5 19.5 27Z"
          fill={resolvedHairColor}
        />
      )}

      {/* Face Accessories */}
      {accessoryStyle === "glasses" && (
        <g stroke={resolvedAccent} strokeWidth="1.7">
          <rect
            x="23"
            y="25.8"
            width="7.5"
            height="5.4"
            rx="2"
            fill="#93C5FD"
            fillOpacity="0.22"
          />
          <rect
            x="33.5"
            y="25.8"
            width="7.5"
            height="5.4"
            rx="2"
            fill="#93C5FD"
            fillOpacity="0.22"
          />
          <line x1="30.5" y1="28.3" x2="33.5" y2="28.3" />
        </g>
      )}
      {accessoryStyle === "sunglasses" && (
        <g stroke="#0F172A" strokeWidth="1.5">
          <rect
            x="22.5"
            y="25.5"
            width="8.2"
            height="5.8"
            rx="2"
            fill="#0F172A"
          />
          <rect
            x="33.3"
            y="25.5"
            width="8.2"
            height="5.8"
            rx="2"
            fill="#0F172A"
          />
          <line x1="30.7" y1="28" x2="33.3" y2="28" />
        </g>
      )}
      {accessoryStyle === "headband" && (
        <path
          d="M20.5 19C24.5 14.2 39.5 14.2 43.5 19"
          stroke={resolvedAccent}
          strokeWidth="2.8"
          strokeLinecap="round"
        />
      )}
    </svg>
  );
}
