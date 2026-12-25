import { useEffect, useMemo, useRef } from "react";
import { current, distance } from "../../engine/city";
import { inChurchPrecinct, inEuropeanPark } from "../../engine/southExtension";
import {
  getPlayerMapPosition,
  worldToMap,
  type WorldBounds,
} from "../../engine/map/MapCoordinateService";
import {
  playerPose,
  type CapturedMapTexture,
} from "../../engine/map/mapRuntime";
import { computePedestrianRoute } from "../../engine/map/MapNavigationService";
import { findMapLocation, mapLocations } from "./MapRegistry";
import { CATEGORY_COLOR, ServiceGlyph } from "./MapMarker";
import { useMapStore } from "./MapStore";

const MAP_SPACE = 1000;
const MINI_PX = 200;

export function MiniMap({
  x,
  z,
  captured,
  bounds,
}: {
  x: number;
  z: number;
  captured: CapturedMapTexture | null;
  bounds: WorldBounds;
}) {
  const mode = useMapStore((s) => s.mode);
  const miniZoom = useMapStore((s) => s.miniZoom);
  const destinationId = useMapStore((s) => s.destinationId);
  const open = useMapStore((s) => s.open);
  const setOpen = useMapStore((s) => s.setOpen);
  const toggleMode = useMapStore((s) => s.toggleMode);
  const cycleMiniZoom = useMapStore((s) => s.cycleMiniZoom);
  const setDestinationId = useMapStore((s) => s.setDestinationId);

  const stageRef = useRef<HTMLDivElement>(null);
  const arrowRef = useRef<HTMLDivElement>(null);
  const compassRef = useRef<HTMLSpanElement>(null);

  const destination = findMapLocation(destinationId);
  const cell = current(x, z);
  let district = cell?.district ?? "Maple Street";
  let street =
    Math.abs(z) < 16
      ? "Maple Street"
      : z < 0
        ? "North Avenue"
        : "South Boulevard";

  if (inEuropeanPark(x, z)) {
    district = "Jardin Royal Park";
    street =
      z < 37.2
        ? "Swan Lake"
        : z < 52.8
          ? "Versailles Rose Garden"
          : "La Victoire Plaza";
  } else if (inChurchPrecinct(x, z)) {
    district = "St. Maple Cathedral";
    street = "Cathedral Precinct";
  }

  const navRoute = useMemo(() => {
    if (!destination) return null;
    return computePedestrianRoute(
      { x, z },
      { x: destination.x, z: destination.z },
    );
  }, [destination, x, z]);

  const nearbyMarkers = useMemo(
    () =>
      mapLocations
        .filter(
          (loc) =>
            loc.id === destinationId ||
            distance({ x, z }, { x: loc.x, z: loc.z }) < 75,
        )
        .map((loc) => ({
          loc,
          ...worldToMap(loc.x, loc.z, MAP_SPACE, bounds),
        })),
    [x, z, destinationId, bounds],
  );

  // Only update the minimap while the player moves or turns.
  useEffect(() => {
    let raf = 0;
    // Scale: at miniZoom=1, ~96m spans the 200px viewport
    const pxPerMapUnit = ((MINI_PX / 96) * bounds.span * miniZoom) / MAP_SPACE;

    let lastX = Infinity,
      lastZ = Infinity,
      lastYaw = Infinity,
      lastTime = 0;
    const tick = (time: number) => {
      raf = window.requestAnimationFrame(tick);
      if (
        time - lastTime < 32 ||
        (lastX === playerPose.x &&
          lastZ === playerPose.z &&
          lastYaw === playerPose.yaw)
      )
        return;
      lastTime = time;
      lastX = playerPose.x;
      lastZ = playerPose.z;
      lastYaw = playerPose.yaw;
      const { u, v, headingDeg } = getPlayerMapPosition(
        playerPose.x,
        playerPose.z,
        playerPose.yaw,
        MAP_SPACE,
        bounds,
      );
      const stage = stageRef.current;
      const arrow = arrowRef.current;
      const compass = compassRef.current;
      const mapRotate = mode === "heading-up" ? -headingDeg : 0;

      if (stage) {
        const half = MINI_PX / 2;
        stage.style.transform = `translate(${half}px, ${half}px) rotate(${mapRotate}deg) scale(${pxPerMapUnit}) translate(${-u}px, ${-v}px)`;
      }
      if (arrow) {
        const arrowDeg = mode === "heading-up" ? 0 : headingDeg;
        arrow.style.transform = `translate(-50%, -50%) rotate(${arrowDeg}deg)`;
      }
      if (compass) {
        compass.style.transform = `rotate(${mapRotate}deg)`;
      }
    };
    raf = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(raf);
  }, [bounds, mode, miniZoom]);

  const routeSvgPoints = useMemo(() => {
    if (!navRoute || navRoute.points.length < 2) return "";
    return navRoute.points
      .map((pt) => {
        const m = worldToMap(pt.x, pt.z, MAP_SPACE, bounds);
        return `${m.u.toFixed(1)},${m.v.toFixed(1)}`;
      })
      .join(" ");
  }, [navRoute, bounds]);

  return (
    <div className="minimap-shell">
      <div className="minimap-frame">
        <button
          type="button"
          className="mini minimap-viewport"
          onClick={() => setOpen(true)}
          aria-label="City map"
          title="Open World Map (M)"
        >
          <div ref={stageRef} className="minimap-stage">
            {captured ? (
              <img
                src={captured.dataUrl}
                alt="3D city top-down map"
                className="minimap-texture"
                draggable={false}
              />
            ) : (
              <div className="minimap-loading">Capturing 3D map…</div>
            )}
            <svg
              className="minimap-overlay"
              viewBox={`0 0 ${MAP_SPACE} ${MAP_SPACE}`}
              aria-hidden="true"
            >
              {routeSvgPoints && (
                <polyline
                  points={routeSvgPoints}
                  fill="none"
                  stroke="#38bdf8"
                  strokeWidth="12"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}
              {nearbyMarkers.map(({ loc, u, v }) => {
                const isDest = loc.id === destinationId;
                return (
                  <g
                    key={loc.id}
                    transform={`translate(${u}, ${v})`}
                    className={isDest ? "mm-pin dest" : "mm-pin"}
                  >
                    <circle
                      r={isDest ? 17 : 12}
                      fill={CATEGORY_COLOR[loc.category]}
                      stroke="#ffffff"
                      strokeWidth={isDest ? 3.5 : 2}
                    />
                    <g
                      transform={`translate(-7, -7) scale(0.88)`}
                      color="#ffffff"
                    >
                      <ServiceGlyph kind={loc.category} />
                    </g>
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Center player directional arrow */}
          <div ref={arrowRef} className="minimap-player" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="22" height="22">
              <path
                d="M12 2 20 20 12 15.8 4 20 12 2z"
                fill="#38bdf8"
                stroke="#ffffff"
                strokeWidth="2"
                strokeLinejoin="round"
              />
            </svg>
          </div>

          <span ref={compassRef} className="minimap-north" aria-hidden="true">
            N
          </span>
        </button>

        <div className="minimap-controls">
          <button
            type="button"
            onClick={toggleMode}
            title={
              mode === "north-up"
                ? "North-up (switch to Heading-up)"
                : "Heading-up (switch to North-up)"
            }
          >
            {mode === "north-up" ? "N↑" : "H↑"}
          </button>
          <button
            type="button"
            onClick={cycleMiniZoom}
            title="Change Mini Map zoom"
          >
            {miniZoom}×
          </button>
          <button
            type="button"
            onClick={() => setOpen(true)}
            title="Open World Map (M)"
          >
            M
          </button>
        </div>

        <div className="minimap-footer">
          <strong>{district}</strong>
          <span>{street}</span>
        </div>
      </div>

      {destination && !open && navRoute && (
        <button
          type="button"
          className="guide minimap-nav-pill"
          onClick={() => setDestinationId(null)}
          title="Clear navigation route"
        >
          <span>
            {navRoute.arrived
              ? destination.outdoor
                ? `${destination.name} · Arrived`
                : `${destination.name} · Press E to enter`
              : `${destination.name} · ${navRoute.totalMeters} m`}
          </span>
          <strong>×</strong>
        </button>
      )}
    </div>
  );
}
