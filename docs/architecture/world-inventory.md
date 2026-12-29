# LifeLingo 3D World & Object Inventory

> Evidence-based audit of `src/fe` (Three.js / React) and `src/be` (Spring Boot / PostgreSQL).
> Every coordinate, asset path, collider, NPC, and interaction below is verified from actual source code. Missing or unmounted data is explicitly marked.

---

## 1. Executive Summary

| Metric | Verified Count | Source of Truth |
|---|---|---|
| **Total Registered Buildings** | **35** | `src/fe/public/assets/3d/city/index.json` (`footprints`), `rooms/index.json`, `previews/index.json` |
| — Core Maple Street Buildings (`maple.json`) | **6** | `home`, `cafe`, `market`, `library`, `school`, `diner` |
| — City Lot Buildings (`city.sites` / `cell.lots`) | **29** | Rendered via `<Batch>` in `CityScene.tsx` |
| **Districts / Spatial Cells** | **4** | `0:-1` Food, `1:-1` Market, `0:0` Maple Street, `1:0` Garden |
| **Custom Rich Interior Scenes** | **5** | `cafe` (Starbucks), `cinema` (CGV), `market` (GS25), `pharmacy` (FPT Long Chau), `gas-station` (Station Gas Ba Do) |
| **Generic Static GLB Interiors** | **30** | `<Interior>` loading `/assets/3d/rooms/{id}.glb` + 1 staff NPC |
| **Unmounted / Orphan Interior Specs** | **1** | `src/fe/src/engine/tgdd/layout.ts` (The Gioi Di Dong — defined but not wired to `pet-shop`) |
| **Outdoor Autonomous Pedestrians** | **24** | `src/fe/src/engine/people.ts` (`Residents.tsx`) |
| **Outdoor Fleet Vehicles** | **7** (+ GrabBikes) | `src/fe/src/engine/lanes.ts`, `Vehicles.tsx`, `GrabBikes.tsx` |
| **World Bounds** | `X ∈ [-23.8, 71.4]` (95.2m), `Z ∈ [-48.495, 16.165]` (64.66m) | `city/index.json` |
| **Player Outdoor Spawn** | `[-4.356, 0, -3.65]` (eye `Y = 1.62m`) | `worlds/maple.json` (`SPAWN_PLAYER`) |

---

## 2. Coordinate System & Transform Conventions

- **Engine Space (Three.js)**: Right-handed **Y-up** (`+X` East, `+Y` Up, `+Z` South, `-Z` North), units in **meters** (`1 unit = 1m`).
- **Blender → glTF Conversion**: Baked into `.glb` exports (`Blender X → glTF X`, `Blender Z → glTF Y`, `Blender Y → glTF -Z`).
- **Rotations**: Stored and executed in **radians** (`Euler` order `"YXZ"` on player camera).
  - `side = -1` (North side of road): facade faces `+Z` (South), `rotationY = 0` (`<Batch>` scale `[1, 1, 1]`).
  - `side = +1` (South side of road): facade faces `-Z` (North), `rotationY = π` (`<Batch>` scale `[-1, 1, -1]`).
  - `maple.json` core buildings: `rotation = [0, 0, 0]`, `scale = [0.84, 1, 1]`.
- **Interior Local Space**:
  - Origin `(0, 0, 0)` at entrance doorway; interior extends along `-Z` (`Z ∈ [-12, 0]` standard, `[-24, 0]` GS25, `[-25, 0]` Pharmacy).
  - Exception: **Cinema Lobby** is centered at `(0, 0, 0)` with `Z ∈ [-9, 9]` and entrance at `+Z`.
- **Street Grid Metrics** (`city/index.json`): `cellWidth = 47.6m`, `cellDepth = 32.33m`, `roadHalfWidth = 3.4m`, `laneOffset = 1.7m`, `berth = 2.33m`, `pickup = 4.27m`, `crossing = 4.76m`, `facadeLine = 5.85m`.

---

## 3. Complete Building Registry (35 Buildings)

| # | Building ID | Display Name | Business Type | District (`chunkX:chunkZ`) | Position `[X, Y, Z]` | Facing (`side`) | Size `W × H × D` (m) | Exterior Model | Interior Type | Interior Spawn `[X, Z]` |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `cafe` | Starbucks Coffee | `COFFEE_SHOP` | Maple Street (`0:0`) | `[-4.356, 0, -6.765]` | `-1` (`+Z`) | `8.78 × 8.40 × 10.46` | `/assets/3d/buildings/cafe.glb` | Custom (`CafeInterior`) | `[0, -1.25]` |
| 2 | `market` | GS25 | `CONVENIENCE_STORE` | Maple Street (`0:0`) | `[4.462, 0, -6.765]` | `-1` (`+Z`) | `8.78 × 8.40 × 10.46` | `/assets/3d/buildings/market.glb` | Custom (`StoreScene`) | `[0, -1.25]` |
| 3 | `home` | Maple House | `RESIDENTIAL` | Maple Street (`0:0`) | `[-13.258, 0, -6.425]` | `-1` (`+Z`) | `8.95 × 6.83 × 10.80` | `/assets/3d/buildings/home.glb` | GLB (`rooms/home.glb`) | `[0, -1.25]` |
| 4 | `library` | FPT University Library | `LIBRARY` | Maple Street (`0:0`) | `[-13.342, 0, 6.765]` | `+1` (`-Z`) | `8.78 × 8.40 × 10.46` | `/assets/3d/buildings/library.glb` | GLB (`rooms/library.glb`) | `[0, -1.25]` |
| 5 | `school` | IIG Vietnam | `SCHOOL` | Maple Street (`0:0`) | `[-4.524, 0, 6.765]` | `+1` (`-Z`) | `8.78 × 8.40 × 10.46` | `/assets/3d/buildings/school.glb` | GLB (`rooms/school.glb`) | `[0, -1.25]` |
| 6 | `diner` | Sunny Diner | `RESTAURANT` | Maple Street (`0:0`) | `[4.378, 0, 6.425]` | `+1` (`-Z`) | `8.95 × 6.83 × 10.80` | `/assets/3d/buildings/diner.glb` | GLB (`rooms/diner.glb`) | `[0, -1.25]` |
| 7 | `laundry` | Laundry | `LAUNDRY` | Maple Street (`0:0`) | `[13.311, 0, -5.846]` | `-1` (`+Z`) | `8.84 × N/A × 10.24` | `/assets/3d/previews/laundry-exterior.glb` | GLB (`rooms/laundry.glb`) | `[0, -1.25]` |
| 8 | `taxi-stand` | Xanh SM Taxi Station | `TRANSIT_STATION` | Maple Street (`0:0`) | `[13.311, 0, 5.846]` | `+1` (`-Z`) | `8.84 × N/A × 10.24` | `/assets/3d/previews/taxi-stand-exterior-1b7c7d72c896.glb` | GLB (`rooms/taxi-stand.glb`) | `[0, -1.25]` |
| 9 | `bakery` | Tous les Jours | `BAKERY` | Food (`0:-1`) | `[-13.320, 0, -38.176]` | `-1` (`+Z`) | `8.84 × N/A × 10.24` | `/assets/3d/previews/bakery-exterior.glb` | GLB (`rooms/bakery.glb`) | `[0, -1.25]` |
| 10 | `fast-food` | Jollibee | `FAST_FOOD` | Food (`0:-1`) | `[-4.440, 0, -38.176]` | `-1` (`+Z`) | `8.84 × N/A × 10.24` | `/assets/3d/previews/fast-food-exterior.glb` | GLB (`rooms/fast-food.glb`) | `[0, -1.25]` |
| 11 | `pizza-house` | Pizza 4P's | `RESTAURANT` | Food (`0:-1`) | `[4.440, 0, -38.176]` | `-1` (`+Z`) | `8.84 × N/A × 10.24` | `/assets/3d/previews/pizza-house-exterior.glb` | GLB (`rooms/pizza-house.glb`) | `[0, -1.25]` |
| 12 | `ice-cream-shop` | MIXUE | `DESSERT_SHOP` | Food (`0:-1`) | `[13.320, 0, -38.176]` | `-1` (`+Z`) | `8.84 × N/A × 10.24` | `/assets/3d/previews/ice-cream-shop-exterior.glb` | GLB (`rooms/ice-cream-shop.glb`) | `[0, -1.25]` |
| 13 | `convenience-store` | Convenience Store | `CONVENIENCE_STORE` | Food (`0:-1`) | `[-14.560, 0, -26.484]` | `+1` (`-Z`) | `7.24 × N/A × 10.24` | `/assets/3d/previews/convenience-store-exterior.glb` | GLB (`rooms/convenience-store.glb`) | `[0, -1.25]` |
| 14 | `clothing-store` | Clothing Store | `CLOTHING_STORE` | Food (`0:-1`) | `[-7.280, 0, -26.484]` | `+1` (`-Z`) | `7.24 × N/A × 10.24` | `/assets/3d/previews/clothing-store-exterior.glb` | GLB (`rooms/clothing-store.glb`) | `[0, -1.25]` |
| 15 | `shoe-store` | Shoe Store | `SHOE_STORE` | Food (`0:-1`) | `[0.000, 0, -26.484]` | `+1` (`-Z`) | `7.24 × N/A × 10.24` | `/assets/3d/previews/shoe-store-exterior.glb` | GLB (`rooms/shoe-store.glb`) | `[0, -1.25]` |
| 16 | `bookstore` | Bookstore | `BOOKSTORE` | Food (`0:-1`) | `[7.280, 0, -26.484]` | `+1` (`-Z`) | `7.24 × N/A × 10.24` | `/assets/3d/previews/bookstore-exterior.glb` | GLB (`rooms/bookstore.glb`) | `[0, -1.25]` |
| 17 | `electronics-store` | Electronics Store | `ELECTRONICS_STORE` | Food (`0:-1`) | `[14.560, 0, -26.484]` | `+1` (`-Z`) | `7.24 × N/A × 10.24` | `/assets/3d/previews/electronics-store-exterior.glb` | GLB (`rooms/electronics-store.glb`) | `[0, -1.25]` |
| 18 | `flower-shop` | Photoism | `PHOTO_BOOTH` | Market (`1:-1`) | `[33.040, 0, -38.176]` | `-1` (`+Z`) | `7.24 × N/A × 10.24` | `/assets/3d/previews/flower-shop-exterior.glb` | GLB (`rooms/flower-shop.glb`) | `[0, -1.25]` |
| 19 | `pet-shop` | The Gioi Di Dong | `ELECTRONICS_STORE` | Market (`1:-1`) | `[40.320, 0, -38.176]` | `-1` (`+Z`) | `7.24 × N/A × 10.24` | `/assets/3d/previews/pet-shop-exterior.glb` | GLB (`rooms/pet-shop.glb`; `tgdd` unmounted) | `[0, -1.25]` |
| 20 | `gift-shop` | Gift Shop | `GIFT_SHOP` | Market (`1:-1`) | `[47.600, 0, -38.176]` | `-1` (`+Z`) | `7.24 × N/A × 10.24` | `/assets/3d/previews/gift-shop-exterior.glb` | GLB (`rooms/gift-shop.glb`) | `[0, -1.25]` |
| 21 | `hotel` | Hilton Hotel | `HOTEL` | Market (`1:-1`) | `[54.880, 0, -38.176]` | `-1` (`+Z`) | `7.24 × N/A × 10.24` | `/assets/3d/previews/hotel-exterior.glb` | GLB (`rooms/hotel.glb`) | `[0, -1.25]` |
| 22 | `union-bank` | MB Bank | `BANK` | Market (`1:-1`) | `[62.160, 0, -38.176]` | `-1` (`+Z`) | `7.24 × N/A × 10.24` | `/assets/3d/previews/union-bank-exterior.glb` | GLB (`rooms/union-bank.glb`) | `[0, -1.25]` |
| 23 | `public-park` | Bach Hoa Xanh | `SUPERMARKET` | Market (`1:-1`) | `[34.280, 0, -26.484]` | `+1` (`-Z`) | `8.84 × N/A × 10.24` | `/assets/3d/previews/public-park-exterior.glb` | GLB (`rooms/public-park.glb`) | `[0, -1.25]` |
| 24 | `post-office` | Vietnam Post | `POST_OFFICE` | Market (`1:-1`) | `[43.160, 0, -26.484]` | `+1` (`-Z`) | `8.84 × N/A × 10.24` | `/assets/3d/previews/post-office-exterior-optimized.glb` | GLB (`rooms/post-office.glb`) | `[0, -1.25]` |
| 25 | `police-station` | Police Station | `POLICE_STATION` | Market (`1:-1`) | `[52.040, 0, -26.484]` | `+1` (`-Z`) | `8.84 × N/A × 10.24` | `/assets/3d/previews/police-station-exterior.glb` | GLB (`rooms/police-station.glb`) | `[0, -1.25]` |
| 26 | `information-center` | Information Center | `INFO_CENTER` | Market (`1:-1`) | `[60.920, 0, -26.484]` | `+1` (`-Z`) | `8.84 × N/A × 10.24` | `/assets/3d/previews/information-center-exterior.glb` | GLB (`rooms/information-center.glb`) | `[0, -1.25]` |
| 27 | `cinema` | CGV Cinemas | `CINEMA` | Garden (`1:0`) | `[34.280, 0, -5.846]` | `-1` (`+Z`) | `8.84 × N/A × 10.24` | `/assets/3d/previews/cinema-exterior-optimized.glb` | Custom (`Theater`: Lobby + 3 Auditoriums) | `[0, 7.6]` |
| 28 | `pharmacy` | FPT Long Chau Pharmacy | `PHARMACY` | Garden (`1:0`) | `[43.160, 0, -5.846]` | `-1` (`+Z`) | `8.84 × N/A × 10.24` | `/assets/3d/previews/pharmacy-exterior-optimized.glb` | Custom (`PharmacyScene`) | `[0, -1.25]` |
| 29 | `gym` | CITIGYM | `GYM` | Garden (`1:0`) | `[52.040, 0, -5.846]` | `-1` (`+Z`) | `8.84 × N/A × 10.24` | `/assets/3d/previews/gym-exterior.glb` | GLB (`rooms/gym.glb`) | `[0, -1.25]` |
| 30 | `bus-stop` | Bus Stop | `TRANSIT_STATION` | Garden (`1:0`) | `[60.920, 0, -5.846]` | `-1` (`+Z`) | `8.84 × N/A × 10.24` | `/assets/3d/previews/bus-stop-exterior.glb` | GLB (`rooms/bus-stop.glb`) | `[0, -1.25]` |
| 31 | `medical-clinic` | Medical Clinic | `CLINIC` | Garden (`1:0`) | `[33.040, 0, 5.846]` | `+1` (`-Z`) | `7.24 × N/A × 10.24` | `/assets/3d/previews/medical-clinic-exterior.glb` | GLB (`rooms/medical-clinic.glb`) | `[0, -1.25]` |
| 32 | `dental-clinic` | Dental Clinic | `CLINIC` | Garden (`1:0`) | `[40.320, 0, 5.846]` | `+1` (`-Z`) | `7.24 × N/A × 10.24` | `/assets/3d/previews/vinmec-exterior-optimized-v2.glb` | GLB (`rooms/dental-clinic.glb`) | `[0, -1.25]` |
| 33 | `barber-shop` | 30Shine | `BARBER_SHOP` | Garden (`1:0`) | `[47.600, 0, 5.846]` | `+1` (`-Z`) | `7.24 × N/A × 10.24` | `/assets/3d/previews/barber-shop-exterior.glb` | GLB (`rooms/barber-shop.glb`) | `[0, -1.25]` |
| 34 | `auto-repair` | Honda HEAD | `AUTO_SERVICE` | Garden (`1:0`) | `[54.880, 0, 5.846]` | `+1` (`-Z`) | `7.24 × N/A × 10.24` | `/assets/3d/previews/auto-repair-exterior.glb` | GLB (`rooms/auto-repair.glb`) | `[0, -1.25]` |
| 35 | `gas-station` | Station Gas Ba Do | `GAS_STATION` | Garden (`1:0`) | `[62.160, 0, 5.846]` | `+1` (`-Z`) | `7.24 × N/A × 10.24` | `/assets/3d/previews/gas-station-exterior.glb` | Custom (`GasScene` + `OutdoorGasDelivery`) | `[0, -1.25]` |

---

## 4. Interior Object & NPC Inventory by Custom Scene

### 4.1 Coffee Shop (`cafe` — Starbucks / Juniper Coffee)
- **Bounds**: `12m × 4.02m × 12m` (`X ∈ [-6, 6]`, `Z ∈ [-12, 0]`).
- **Zones**: Main Bar Counter, Back Bar Wall, Lounge Sofa Sanctuary, Window/Dining Tables (6 groups), Condiment & Recycling Corner.
- **NPCs (5)**: Leo (Barista, `[0, -9.2]`), Maya (Floor Server, `[2.25, -6.35]`, 4-waypoint patrol), Autonomous Customer (Emma/Chloe/Hannah), 2 Seated Patrons.
- **Interactive / Functional Objects**:
  - 14 Vocabulary/Interaction Anchors: `espresso-machine`, `pastry-case`, `pos-terminal`, `menu-board`, `coffee-shelves`, `takeaway-cups`, `chalkboard`, `condiment-station`, `trash-can`, `lounge-sofa`, `laptop-desk`, `restroom-sign`, `staff-only`, `pickup-counter`.
  - 3 Seat Anchors: `lounge-sofa`, `window-table-left`, `dining-table-right`.
  - 13 GLB Models (`/assets/cafe-real/models/`): `wooden_table_02`, `GreenChair_01`, `sofa_02`, `mid_century_lounge_chair`, `ArmChair_01`, `coffee_table_round_01`, `modern_ceiling_lamp_01`, `croissant`, `strawberry_chocolate_cake`, `tea_set_01`, `ceramic_vase_01`, `potted_plant_04`, `metal_jug`.
  - Dynamic Procedural Props: `TakeawayCupMesh`, `ServedFoodMesh`, `ServingTrayMesh`, `HeldPlayerCup`, `CafePointHand`.
- **Interactions**: `ENTER`, `EXIT`, `TALK`, `SIT`, `STAND`, `PICK_UP` (drink/straw/napkin), `DISPOSE` (trash), `SIP`, `EAT`, `POINT` (`[Q]`), `INSPECT` (gaze+`[E]` or hover+click).

### 4.2 Convenience Store (`market` — GS25)
- **Bounds**: `20m × 4.1m × 24m` (`X ∈ [-10, 10]`, `Z ∈ [-24, 0]`).
- **Zones**: 8 double-sided aisles (`Snacks`, `Candy`, `Noodles`, `Bakery`, `Personal care`, `Household`, `Fresh food`, `Hot food`), 4 rear coolers (`Beverages`, `Dairy`, `Ready meals`, `Frozen`), 5 self-serve food/drink stations, Front-left Checkout & Self-checkout, Window Dining Bar (4 stools), Staff Only room.
- **NPCs (7)**: Cashier, Manager, Stock clerk, Cook, Cleaner, 2 Customers (+ multiplayer `others`).
- **Objects**: `coffee-unit.glb`, `shelf.glb` (15 packaging families, 104 SKUs instanced with KTX2/WebP atlas), `inspect.glb` (3D product inspector), 12 gondolas/coolers, 2 checkout counters (POS, scanner, bags), 9 stacked baskets, 4 bar stools, 3 recycling bins (`CANS`, `PAPER`, `WASTE`), microwave/hot-water/ice/noodle stations.
- **Interactions**: `ENTER`, `EXIT`, `PICK_UP` (basket), `INSPECT` / `BUY` (12 product zones), `PAY` (checkout/self-checkout), `USE` (5 self-serve stations), `TALK` (7 NPCs), `SIT` / `STAND` / `EAT` (window bar).

### 4.3 Cinema (`cinema` — CGV Cinemas)
- **Rooms (4)**: Lobby (`22m × 5m × 18m`, `Z ∈ [-9, 9]`) + 3 Stepped Auditoriums (`18m × 11m × 22m`, 60 seats each = 180 seats total).
- **NPCs**: 6 Lobby hosts (Ticket seller, Popcorn seller, Usher, Manager, Cleaner, Moviegoer) + 2 seated audience members per auditorium.
- **Objects**: `Kiosk.glb` (×2), `Popper.glb` (×1), `CinemaPendant.glb` (×4), `Velvet.glb` (×60 instanced seats/room), Box Office & Concessions counters, 3 Auditorium Portals, 2 Waiting Sofas, 2 Trash Bins, `YouTubeScreen` / `LocalScreen`, outdoor `<Marquee />`.
- **Interactions**: `ENTER`, `EXIT`, `TELEPORT` (Lobby ↔ Auditorium 01–03), `USE` (Ticket Kiosk, Remote `[P]`), `TALK` (6 hosts), `SIT` / `STAND` (180 seats).

### 4.4 Pharmacy (`pharmacy` — FPT Long Chau)
- **Bounds**: `18m × 3.5m × 25m` (`X ∈ [-9, 9]`, `Z ∈ [-25, 0]`).
- **Zones**: 8 product zones (`Vitamins & Supplements`, `Oral Care`, `Mother & Baby Care`, `Personal Care`, `Skincare`, `First Aid`, `Medical Equipment`, `Prescription Medicine`), Checkout, Basket Stand, Waiting Area (4 chairs), Consultation Counter.
- **NPCs (6)**: Dr. Minh (Pharmacist), Ms. Linh (Prescription Pharmacist), Mr. Huy (Customer Service), Ms. Trang (Cashier), Anna (Customer), David (Waiting Customer).
- **Objects**: `pharmacy-architecture.glb` (shell + fixtures), `pharmacy-products.glb` (7 packaging families, ~650 instanced items across 192 SKUs), procedural `DepartmentSigns`, `PharmacistUniformOverlay`.
- **Interactions**: `ENTER`, `EXIT`, `PICK_UP` (basket), `SIT` / `STAND` (4 waiting chairs), `INSPECT` / `BUY` (7 accessible zones), `PAY` (cashier), `TALK` (pharmacists/customers, 8 learning scenarios).

### 4.5 Gas Station (`gas-station` — Station Gas Ba Do)
- **Bounds**: `12m × 4.1m × 12m` (`X ∈ [-6, 6]`, `Z ∈ [-12, 0]`) + outdoor companion at `[62.16, 0, 5.846]`.
- **Zones**: `Z-COUNT` (Order/Dispatch Counter), `Z-ACC` (Accessories & Stove Rack), `Z-STORE` (Cylinder Storage Cage + Digital Scale), `Z-BIKE` (Delivery Motorbike Bay).
- **NPCs (2)**: Alex Miller (Clerk/Dispatcher), Ba Do / Sam Tran (Delivery Rider with 6-stage delivery FSM).
- **Objects (100% procedural Three.js)**: 18 interactive vocabulary anchors (`gas-cylinder-12kg`, `gas-cylinder-45kg`, `portable-gas-canister`, `empty-tank-rack`, `safety-seal`, `weight-scale`, `gas-regulator`, `gas-hose`, `cylinder-valve`, `portable-stove`, `gas-leak-detector`, `fire-extinguisher`, `delivery-motorbike`, `rear-cargo-rack`, `bungee-straps`, `hand-truck`, `delivery-board`, `deposit-receipt`).
- **Interactions**: `ENTER`, `EXIT`, `TALK`, `INSPECT` (gaze+`[E]`), `BUY` / `PAY`, cross-scene `PICK_UP` / carry (`CarriedItemLayer`).

### 4.6 Unmounted Electronics Showroom (`engine/tgdd/`)
- **Status**: Defined in `src/fe/src/engine/tgdd/layout.ts` + `catalogData.json` (20 SKUs, 9 employees, 12 anchors, 13 wall colliders, 8 missions), **not currently mounted** in `main.tsx` (entering `pet-shop` renders static `rooms/pet-shop.glb`).

---

## 5. Hardcoded Data & Missing Metadata Gaps

1. **Building metadata split across 5 places**: `city/index.json`, `worlds/maple.json`, `buildings.ts`, `MapRegistry.ts`, and 15 `*Brand.ts` files.
2. **Missing building heights (`H`)**: The 29 lot buildings do not declare `height` in `city/index.json` (only the 6 `maple.json` buildings store 3D bounding box heights).
3. **Hardcoded interior routing**: `main.tsx` and `Portals.tsx` branch on literal building IDs (`"cafe"`, `"cinema"`, `"market"`, `"pharmacy"`, `"gas-station"`).
4. **Duplicated interaction & presence code**: Gaze-inspection logic is duplicated between `cafeObjects.ts` and `gas/layout.ts`; seating is split between `CafeSeat` and `seating.ts`; multiplayer presence is duplicated in `store/presence.ts` and `pharmacy/presence.ts`.
5. **No backend persistence for world/buildings/scenes/objects**: Existing `npc_employees.building_id`, `npc_knowledge.building_id`, and `npc_learning_scenarios.building_id` reference `building_id = 1` (Cafe) as an unbacked `Long` ID awaiting the `world` module.
