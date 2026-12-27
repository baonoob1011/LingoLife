import { useState } from "react";
import { MapPin, MessageCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import cityDioramaWebp from "../assets/lifelingo-city-diorama.webp";
import { DIORAMA_SPOTS, VERIFIED_STATS } from "../config/showcaseData";

export function AuthCityShowcase() {
  const [activeId, setActiveId] = useState<string>(DIORAMA_SPOTS[0].id);
  const activeSpot =
    DIORAMA_SPOTS.find((spot) => spot.id === activeId) ?? DIORAMA_SPOTS[0];
  const ActiveIcon = activeSpot.icon;

  return (
    <aside
      aria-label="LifeLingo 3D Virtual City Preview"
      className="auth-showcase-stage relative hidden flex-col justify-between gap-3 overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0E0D14] p-6 text-zinc-50 select-none lg:flex xl:p-8"
    >
      <div
        className="auth-stage-grid pointer-events-none absolute inset-0"
        aria-hidden="true"
      />
      <div
        className="auth-ambient-glow pointer-events-none absolute inset-0"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-violet-400/40 to-transparent"
        aria-hidden="true"
      />

      {/* Top Bar: Brand Identity + Quiet World Indicator */}
      <div className="relative z-10 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div
            className="flex size-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#8B5CF6] to-[#6D28D9] text-xs font-bold tracking-tight text-white shadow-[0_8px_24px_-6px_rgba(139,92,246,0.7)] ring-1 ring-white/15"
            aria-hidden="true"
          >
            LL
          </div>
          <div className="flex flex-col leading-tight">
            <span className="text-[15px] font-semibold tracking-tight text-white">
              LifeLingo
            </span>
            <span className="text-xs text-zinc-400">
              Interactive 3D Language World
            </span>
          </div>
        </div>

        <div className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.09] bg-white/[0.04] px-3 py-1.5 text-xs text-zinc-300 backdrop-blur-sm">
          <MapPin className="size-3.5 text-violet-400" aria-hidden="true" />
          <span className="font-medium text-zinc-200">Maple City</span>
        </div>
      </div>

      {/* Center Hero Stage: Expanded 3D Diorama + Interactive Landmark Hotspots */}
      <div className="relative z-10 my-auto flex flex-col items-center justify-center gap-3">
        <div className="auth-diorama-reveal relative w-full max-w-[740px]">
          <div
            className="auth-diorama-halo pointer-events-none absolute inset-x-[10%] bottom-[4%] h-[36%] rounded-full"
            aria-hidden="true"
          />

          <div className="auth-diorama-float relative">
            <img
              src={cityDioramaWebp}
              alt="Isometric 3D miniature city diorama of LifeLingo showing a glass corner coffee house, bakery, colorful boutiques, illuminated library, glowing cinema, cherry-blossom park pond with arched bridge and fountain, and learners strolling and talking"
              width={1152}
              height={864}
              decoding="async"
              fetchPriority="high"
              className="auth-diorama-image mx-auto block h-[clamp(255px,41vh,490px)] w-auto max-w-full"
            />

            {DIORAMA_SPOTS.map((spot) => {
              const Icon = spot.icon;
              const isActive = spot.id === activeSpot.id;
              return (
                <button
                  key={spot.id}
                  type="button"
                  aria-pressed={isActive}
                  onMouseEnter={() => setActiveId(spot.id)}
                  onFocus={() => setActiveId(spot.id)}
                  onClick={() => setActiveId(spot.id)}
                  className={cn(
                    "auth-location-pin absolute hidden cursor-pointer items-center gap-2 rounded-full border px-2.5 py-1.5 text-left backdrop-blur-md transition-[border-color,background-color,box-shadow,transform] duration-200 outline-none focus-visible:ring-2 focus-visible:ring-violet-400 xl:flex",
                    spot.positionClass,
                    spot.delayClass,
                    isActive
                      ? "border-violet-400/55 bg-[#1B1630]/90 shadow-[0_12px_32px_-8px_rgba(139,92,246,0.55)]"
                      : "border-white/12 bg-[#13111D]/78 hover:border-white/25 hover:bg-[#191628]/88",
                  )}
                >
                  <span
                    className={cn(
                      "flex size-6 items-center justify-center rounded-full transition-colors duration-200",
                      isActive
                        ? "bg-violet-500 text-white"
                        : "bg-violet-500/18 text-violet-300",
                    )}
                    aria-hidden="true"
                  >
                    <Icon className="size-3.5" />
                  </span>
                  <span className="flex flex-col pr-1 leading-none">
                    <span className="text-[11.5px] font-medium text-zinc-100">
                      {spot.label}
                    </span>
                    <span className="mt-0.5 text-[10px] text-zinc-400">
                      {spot.context}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Live Everyday English Conversation Preview Chip */}
        <div
          key={activeSpot.id}
          aria-live="polite"
          className="auth-dialogue-chip flex w-full max-w-[560px] items-center gap-3 rounded-xl border border-white/[0.09] bg-white/[0.035] px-3.5 py-2.5 backdrop-blur-md"
        >
          <span
            className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-violet-500/18 text-violet-300 ring-1 ring-violet-400/20"
            aria-hidden="true"
          >
            <ActiveIcon className="size-4" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 text-[11px] text-zinc-400">
              <MessageCircle
                className="size-3 text-violet-400"
                aria-hidden="true"
              />
              <span className="font-medium text-zinc-200">
                {activeSpot.label}
              </span>
              <span aria-hidden="true">·</span>
              <span>{activeSpot.context}</span>
            </div>
            <p className="mt-0.5 truncate text-[13px] font-medium text-zinc-100">
              {activeSpot.sampleLine}
            </p>
          </div>
          <span className="shrink-0 rounded-md border border-violet-400/25 bg-violet-500/12 px-2 py-0.5 font-mono text-[10.5px] font-medium text-violet-200">
            {activeSpot.cefr}
          </span>
        </div>
      </div>

      {/* Bottom Storytelling Copy & Tactile Verified Metrics Dock */}
      <div className="relative z-10 flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <h2 className="auth-stagger-1 text-[1.9rem] leading-[1.08] font-semibold tracking-[-0.032em] text-white xl:text-[2.35rem]">
            Your world. Your English.
          </h2>
          <p className="auth-stagger-2 max-w-[48ch] text-sm leading-relaxed text-zinc-300/80 xl:text-[15px]">
            Explore a virtual city, experience everyday conversations, and make
            English part of your life.
          </p>
        </div>

        <div className="auth-stagger-3 grid grid-cols-3 gap-2.5">
          {VERIFIED_STATS.map((stat) => {
            const Icon = stat.icon;
            return (
              <div
                key={stat.label}
                className="flex items-center gap-3 rounded-xl border border-white/[0.08] bg-white/[0.03] px-3.5 py-2.5 backdrop-blur-sm"
              >
                <span
                  className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-violet-500/14 text-violet-300"
                  aria-hidden="true"
                >
                  <Icon className="size-4" />
                </span>
                <div className="flex min-w-0 flex-col leading-tight">
                  <span className="text-[15px] font-semibold tracking-tight text-white tabular-nums">
                    {stat.value}
                  </span>
                  <span className="truncate text-[11.5px] text-zinc-400">
                    {stat.label}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </aside>
  );
}

export function AuthMobileCityBanner() {
  return (
    <div className="relative overflow-hidden rounded-xl border border-white/10 bg-[#0E0D14] px-4 pt-3 pb-4 text-zinc-50 lg:hidden">
      <div
        className="auth-ambient-glow pointer-events-none absolute inset-0"
        aria-hidden="true"
      />
      <div className="relative z-10 flex items-center gap-4">
        <img
          src={cityDioramaWebp}
          alt="LifeLingo 3D miniature city"
          width={1152}
          height={864}
          decoding="async"
          className="auth-diorama-image h-24 w-32 shrink-0 object-contain sm:h-28 sm:w-36"
        />
        <div className="flex flex-col gap-1">
          <h2 className="text-base leading-snug font-semibold tracking-tight text-white">
            Your world. Your English.
          </h2>
          <p className="text-xs leading-relaxed text-zinc-400">
            Explore a virtual city and practice English in everyday places.
          </p>
        </div>
      </div>
    </div>
  );
}
