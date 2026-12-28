import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type WheelEvent as ReactWheelEvent,
} from "react";
import { distance } from "../../engine/city";
import {
  getPlayerMapPosition,
  worldToMap,
  type WorldBounds,
} from "../../engine/map/MapCoordinateService";
import {
  playerPose,
  requestMapRecapture,
  type CapturedMapTexture,
} from "../../engine/map/mapRuntime";
import { computePedestrianRoute } from "../../engine/map/MapNavigationService";
import {
  findMapLocation,
  mapCategories,
  mapDistricts,
  mapLocations,
  type MapLocation,
} from "./MapRegistry";
import {
  CATEGORY_COLOR,
  ServiceGlyph,
  clusterMarkers,
  type MarkerCluster,
} from "./MapMarker";
import { useMapStore } from "./MapStore";

const MAP_SPACE = 1000;
const MIN_ZOOM = 0.75;
const MAX_ZOOM = 4.5;

export function WorldMap({
  x,
  z,
  captured,
  bounds,
  quality,
  onQualityChange,
}: {
  x: number;
  z: number;
  captured: CapturedMapTexture | null;
  bounds: WorldBounds;
  quality: number;
  onQualityChange: (value: number) => void;
}) {
  const open = useMapStore((s) => s.open);
  const setOpen = useMapStore((s) => s.setOpen);
  const query = useMapStore((s) => s.query);
  const setQuery = useMapStore((s) => s.setQuery);
  const category = useMapStore((s) => s.category);
  const setCategory = useMapStore((s) => s.setCategory);
  const district = useMapStore((s) => s.district);
  const setDistrict = useMapStore((s) => s.setDistrict);
  const selectedId = useMapStore((s) => s.selectedId);
  const setSelectedId = useMapStore((s) => s.setSelectedId);
  const destinationId = useMapStore((s) => s.destinationId);
  const setDestinationId = useMapStore((s) => s.setDestinationId);
  const visited = useMapStore((s) => s.visited);
  const toggleStats = useMapStore((s) => s.toggleStats);
  const showLegend = useMapStore((s) => s.showLegend);
  const toggleLegend = useMapStore((s) => s.toggleLegend);

  const viewportRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  }>({ active: false, startX: 0, startY: 0, originX: 0, originY: 0 });

  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });

  const resetView = useCallback(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, []);

  // Automatically fit the full city into the viewport on open
  useEffect(() => {
    if (open) resetView();
  }, [open, resetView]);

  const focusPoint = useCallback(
    (wx: number, wz: number, targetZoom = 2.2) => {
      const vp = viewportRef.current;
      if (!vp) return;
      const rect = vp.getBoundingClientRect();
      const base = Math.min(rect.width, rect.height) - 24;
      const { u, v } = worldToMap(wx, wz, 1, bounds);
      const offsetX = (0.5 - u) * base * targetZoom;
      const offsetY = (0.5 - v) * base * targetZoom;
      setZoom(targetZoom);
      setPan({ x: offsetX, y: offsetY });
    },
    [bounds],
  );

  const player = useMemo(() => ({ x, z }), [x, z]);
  const playerMap = getPlayerMapPosition(
    playerPose.x,
    playerPose.z,
    playerPose.yaw,
    MAP_SPACE,
    bounds,
  );

  const normalizedQuery = query
    .toLowerCase()
    .replace(/^nearest\s+/, "")
    .trim();

  const filteredLocations = useMemo(() => {
    if (!open) return [];
    return mapLocations
      .filter(
        (loc) =>
          (!district || loc.district === district) &&
          (!category || loc.category === category) &&
          (!normalizedQuery || loc.searchText.includes(normalizedQuery)),
      )
      .sort((a, b) => distance(player, a) - distance(player, b));
  }, [open, district, category, normalizedQuery, player]);

  const positioned = useMemo(() => {
    if (!open) return [];
    return filteredLocations.map((location) => ({
      location,
      ...worldToMap(location.x, location.z, MAP_SPACE, bounds),
    }));
  }, [open, filteredLocations, bounds]);

  // Cluster markers when zoomed out; expand to individual service icons when zoomed in
  const clusters: MarkerCluster[] = useMemo(() => {
    if (!open || positioned.length === 0) return [];
    const threshold = zoom < 1.25 ? 44 : zoom < 1.8 ? 22 : 0;
    return clusterMarkers(positioned, threshold);
  }, [open, positioned, zoom]);

  const selected =
    findMapLocation(selectedId) ?? findMapLocation(destinationId);
  const destination = findMapLocation(destinationId);

  const navRoute = useMemo(() => {
    if (!open || !destination) return null;
    return computePedestrianRoute(player, {
      x: destination.x,
      z: destination.z,
    });
  }, [open, destination, player]);

  const routeSvgPoints = useMemo(() => {
    if (!navRoute || navRoute.points.length < 2) return "";
    return navRoute.points
      .map((pt) => {
        const m = worldToMap(pt.x, pt.z, MAP_SPACE, bounds);
        return `${m.u.toFixed(1)},${m.v.toFixed(1)}`;
      })
      .join(" ");
  }, [navRoute, bounds]);

  if (!open) return null;

  function onWheel(e: ReactWheelEvent<HTMLDivElement>) {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.18 : 0.85;
    setZoom((zPrev) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zPrev * factor)));
  }

  function onPointerDown(e: ReactPointerEvent<HTMLDivElement>) {
    if ((e.target as HTMLElement).closest("button")) return;
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      originX: pan.x,
      originY: pan.y,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function onPointerMove(e: ReactPointerEvent<HTMLDivElement>) {
    if (!dragRef.current.active) return;
    setPan({
      x: dragRef.current.originX + (e.clientX - dragRef.current.startX),
      y: dragRef.current.originY + (e.clientY - dragRef.current.startY),
    });
  }

  function onPointerUp(e: ReactPointerEvent<HTMLDivElement>) {
    if (!dragRef.current.active) return;
    dragRef.current.active = false;
    e.currentTarget.releasePointerCapture(e.pointerId);
  }

  function navigateTo(loc: MapLocation) {
    setSelectedId(loc.id);
    setDestinationId(loc.id);
    setOpen(false);
  }

  const markerScale = Math.max(0.45, Math.min(1.15, 1.1 / Math.sqrt(zoom)));

  return (
    <section
      className="atlas worldmap-modal"
      role="dialog"
      aria-label="LifeLingo City"
    >
      <aside className="worldmap-sidebar legend">
        <div className="line">
          <h2>LifeLingo City</h2>
          <button type="button" onClick={() => setOpen(false)}>
            Close
          </button>
        </div>

        <input
          autoFocus
          aria-label="Find a place"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search place or English topic (coffee, prices, symptoms)…"
        />

        <select
          value={district}
          aria-label="District"
          onChange={(e) => setDistrict(e.target.value)}
        >
          <option value="">All districts ({mapDistricts.length})</option>
          {mapDistricts.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>

        <div className="worldmap-cats" role="group" aria-label="Categories">
          <button
            type="button"
            className={category === "" ? "active" : ""}
            onClick={() => setCategory("")}
          >
            All
          </button>
          {mapCategories.map((c) => (
            <button
              key={c.kind}
              type="button"
              className={category === c.kind ? "active" : ""}
              onClick={() => setCategory(category === c.kind ? "" : c.kind)}
            >
              {c.label}
            </button>
          ))}
        </div>

        <div className="results worldmap-results">
          {!filteredLocations.length && <p>No matching locations.</p>}
          {filteredLocations.map((loc) => {
            const isVisited = visited.includes(loc.id);
            const isSelected = selected?.id === loc.id;
            return (
              <button
                key={loc.id}
                type="button"
                className={isSelected ? "wm-item selected" : "wm-item"}
                onClick={() => navigateTo(loc)}
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  setSelectedId(loc.id);
                  focusPoint(loc.x, loc.z, 2.5);
                }}
              >
                <span
                  className="wm-dot"
                  style={{ background: CATEGORY_COLOR[loc.category] }}
                />
                <span className="wm-item-text">
                  <strong>
                    {isVisited ? "✓ " : ""}
                    {loc.name}
                  </strong>
                  <small>
                    {loc.district} · {Math.round(distance(player, loc))} m ·{" "}
                    {loc.difficulty}
                  </small>
                </span>
              </button>
            );
          })}
        </div>

        {selected && (
          <div className="worldmap-detail">
            <div className="line">
              <strong>{selected.name}</strong>
              <span className="wm-badge">
                {visited.includes(selected.id) ? "Visited" : "Not visited"}
              </span>
            </div>
            <small>
              {selected.categoryLabel} · {selected.district} · Open{" "}
              {selected.openingHours}
              {selected.npcs.length > 0
                ? ` · NPC: ${selected.npcs.join(", ")}`
                : ""}
            </small>
            <div className="wm-practice">
              <strong>Practice ({selected.difficulty}):</strong>
              <ul>
                {selected.scenarios.slice(0, 4).map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ul>
              <small>Vocab: {selected.vocabulary.join(" · ")}</small>
            </div>
            <div className="line">
              <button type="button" onClick={() => navigateTo(selected)}>
                Navigate Here
              </button>
              <button
                type="button"
                onClick={() => focusPoint(selected.x, selected.z, 2.6)}
              >
                Focus
              </button>
              {destinationId === selected.id && (
                <button type="button" onClick={() => setDestinationId(null)}>
                  Clear
                </button>
              )}
            </div>
          </div>
        )}

        <div className="line worldmap-bottom-bar">
          <select
            aria-label="Quality"
            value={quality}
            onChange={(e) => onQualityChange(Number(e.target.value))}
          >
            {["Low", "Medium", "High", "Ultra"].map((label, i) => (
              <option key={label} value={i}>
                {label}
              </option>
            ))}
          </select>
          <button type="button" onClick={toggleStats}>
            Stats
          </button>
        </div>
      </aside>

      <div
        ref={viewportRef}
        className="worldmap-viewport"
        onWheel={onWheel}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
      >
        <div
          className="worldmap-stage"
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
          }}
        >
          {captured ? (
            <img
              src={captured.dataUrl}
              alt="LifeLingo City 3D World Map"
              className="worldmap-texture"
              draggable={false}
            />
          ) : (
            <div className="minimap-loading">Capturing 3D City…</div>
          )}

          <svg
            className="worldmap-overlay"
            viewBox={`0 0 ${MAP_SPACE} ${MAP_SPACE}`}
            aria-label="City streets"
          >
            {routeSvgPoints && (
              <polyline
                points={routeSvgPoints}
                fill="none"
                stroke="#38bdf8"
                strokeWidth={7 * markerScale}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}

            {clusters.map((cluster) => {
              if (cluster.items.length > 1) {
                return (
                  <g
                    key={cluster.id}
                    transform={`translate(${cluster.u}, ${cluster.v}) scale(${markerScale})`}
                    className="wm-cluster"
                    onClick={() => {
                      const first = cluster.items[0].location;
                      focusPoint(
                        first.x,
                        first.z,
                        Math.min(MAX_ZOOM, zoom * 1.7),
                      );
                    }}
                  >
                    <circle
                      r="17"
                      fill="#0f172a"
                      stroke="#38bdf8"
                      strokeWidth="3"
                    />
                    <text
                      textAnchor="middle"
                      dy="5"
                      fill="#ffffff"
                      fontSize="13"
                      fontWeight="700"
                    >
                      {cluster.items.length}
                    </text>
                  </g>
                );
              }
              const { location, u, v } = cluster.items[0];
              const isSelected = selected?.id === location.id;
              const isDest = destinationId === location.id;
              return (
                <g
                  key={location.id}
                  transform={`translate(${u}, ${v}) scale(${markerScale})`}
                  className={isSelected || isDest ? "wm-pin active" : "wm-pin"}
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedId(location.id);
                  }}
                  onDoubleClick={(e) => {
                    e.stopPropagation();
                    setSelectedId(location.id);
                    focusPoint(location.x, location.z, 2.8);
                  }}
                >
                  {(isSelected || isDest) && (
                    <circle
                      r="22"
                      fill="none"
                      stroke={isDest ? "#38bdf8" : "#ffe1a4"}
                      strokeWidth="3"
                    />
                  )}
                  <circle
                    r="14"
                    fill={CATEGORY_COLOR[location.category]}
                    stroke="#ffffff"
                    strokeWidth="2.4"
                  />
                  <g transform="translate(-8, -8)" color="#ffffff">
                    <ServiceGlyph kind={location.category} />
                  </g>
                  {(zoom >= 1.5 || isSelected || isDest) && (
                    <text
                      y="25"
                      textAnchor="middle"
                      fill="#ffffff"
                      stroke="#0f172a"
                      strokeWidth="3"
                      paintOrder="stroke"
                      fontSize="11"
                      fontWeight="700"
                    >
                      {location.name}
                    </text>
                  )}
                </g>
              );
            })}

            {/* Live Player Directional Arrow */}
            <g
              transform={`translate(${playerMap.u}, ${playerMap.v}) rotate(${playerMap.headingDeg}) scale(${markerScale})`}
            >
              <circle r="15" fill="#38bdf844" />
              <path
                d="M0 -14 L10 11 L0 5 L-10 11 Z"
                fill="#38bdf8"
                stroke="#ffffff"
                strokeWidth="2.5"
                strokeLinejoin="round"
              />
            </g>
          </svg>
        </div>

        {/* Floating Map Controls */}
        <div className="worldmap-toolbar">
          <button
            type="button"
            onClick={() => setZoom((zPrev) => Math.min(MAX_ZOOM, zPrev * 1.25))}
            title="Zoom in"
          >
            +
          </button>
          <button
            type="button"
            onClick={() => setZoom((zPrev) => Math.max(MIN_ZOOM, zPrev / 1.25))}
            title="Zoom out"
          >
            −
          </button>
          <button type="button" onClick={resetView} title="Fit entire city">
            Reset
          </button>
          <button
            type="button"
            onClick={() => focusPoint(playerPose.x, playerPose.z, 2.2)}
            title="Center on player"
          >
            Player
          </button>
          <button type="button" onClick={toggleLegend} title="Map legend">
            Legend
          </button>
          <button
            type="button"
            onClick={() => requestMapRecapture()}
            title="Refresh city overview"
          >
            Refresh map
          </button>
        </div>

        <span className="worldmap-compass" aria-hidden="true">
          N ↑
        </span>

        {showLegend && (
          <div className="worldmap-legend-popover">
            <strong>Map Legend</strong>
            <div className="wm-legend-grid">
              {mapCategories.map((c) => (
                <div key={c.kind} className="wm-legend-row">
                  <span
                    className="wm-legend-icon"
                    style={{ background: CATEGORY_COLOR[c.kind] }}
                  >
                    <svg viewBox="0 0 16 16" width="12" height="12">
                      <ServiceGlyph kind={c.kind} />
                    </svg>
                  </span>
                  <span>{c.label}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="worldmap-status">
          {captured
            ? `3D City Map (${captured.size}×${captured.size}) · ${filteredLocations.length}/${mapLocations.length} locations · ${visited.length} visited · Scroll to zoom, drag to pan`
            : "Capturing 3D city…"}
        </div>
      </div>
    </section>
  );
}
