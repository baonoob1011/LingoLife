# Object Component System & Validation Registry

> Composition-over-inheritance capability architecture for LifeLingo's 3D objects.

---

## 1. Component Types (`ObjectComponentType`)

Every `ObjectDefinition` can attach zero or more `ObjectComponent` entries (unique per `(object_definition_id, component_type)`):

| Component Type | Purpose | Validated Config Fields (`config` JSONB) | Example Objects |
|---|---|---|---|
| `COLLIDER` | Physics blocking shape | `shape` (`BOX` \| `CYLINDER` \| `SPHERE`), `size` `[w,h,d]` or `radius`/`height`, `isTrigger` (boolean) | Counters, Refrigerators, Tables, Chairs, Shelves |
| `INTERACTABLE` | Proximity / gaze trigger | `radius` (> 0, meters), `promptKey`, `gazeRequired` (boolean), `inputKey` (`E`, `F`, `G`, `Q`) | Espresso Machine, POS, Gas Cylinder, Shelf Zone |
| `OPENABLE` | Hinged / sliding door state | `defaultOpen` (boolean), `openAngleRad` or `slideOffset`, `locked` (boolean) | Refrigerator, Cooler Door, Room Door, Rolling Shutter |
| `PICKABLE` | Can be picked up / carried | `carryPose` (`cup` \| `tray` \| `hand`), `crossSceneCarry` (boolean), `weightKg` | Coffee Cup, Shopping Basket, Portable Gas Canister, Regulator |
| `CONTAINER` | Holds child `ObjectInstance`s | `maxItems` (> 0), `acceptedCategories` (string[]) | Product Shelf, Refrigerator, Pastry Display Case, Serving Tray |
| `INVENTORY` | Exposes catalog / SKUs | `catalogKey`, `atlasUri`, `skuCount` | GS25 Gondola, Long Chau Shelf, TGDD Display Table |
| `SEAT` | Player / NPC seating anchor | `seatCapacity` (>= 1), `seatOffset` `[x,y,z]`, `lookAt` `[x,y,z]`, `cameraHeight` | Lounge Sofa, Window Bar Stool, Waiting Chair, Cinema Velvet Seat |
| `PAYMENT` | Checkout / payment terminal | `methods` (`CASH` \| `CARD` \| `QR`[]), `supportsReceipt` (boolean), `selfCheckout` (boolean) | POS Terminal, Self-Checkout Kiosk, ATM |
| `DISPLAY` | Visual screen / board / signage | `displayType` (`MENU` \| `SIGN` \| `TV` \| `SCREEN` \| `KIOSK`), `textureUri` or `mediaSource` | Menu Board, Delivery Schedule TV, Cinema Screen, Ticket Kiosk |
| `ANIMATION` | Triggerable visual animation | `clipName`, `loop` (boolean), `speed` (> 0) | Espresso Steam, Motorbike Departure, Sliding Glass Door |
| `AUDIO` | Spatial / UI sound effect | `soundKey`, `volume` (`0..1`), `spatial` (boolean) | Espresso Brew, Card Tap Beep, Cylinder Clank, Motorbike Rev |
| `LEARNING` | Links object to English content | `englishTerm`, `vietnameseMeaning`, `cefrLevel`, `exampleSentence`, `scenarioCode`, `xpReward` | All 14 Cafe Anchors, 18 Gas Anchors, Pharmacy & Store Zones |
| `STORAGE` | Persistent item storage | `slotCount` (> 0), `shared` (boolean) | Cylinder Storage Cage, Wardrobe, Locker |
| `TELEPORT` | Scene / room transition trigger | `targetSceneCode`, `targetSpawnCode`, `transitionType` | Entrance Door, Auditorium Portal, Elevator |
| `LIGHT` | Emissive / dynamic light source | `colorHex`, `intensity` (>= 0), `nightOnly` (boolean) | Pendant Lamp, Canopy Strip, Street Lamp |
| `EQUIPMENT` | Interactive appliance / tool | `operationTimeSec` (>= 0), `supportedActions` (string[]), `requiresPower` (boolean) | Espresso Machine, Microwave, Hot Water Dispenser, Digital Weight Scale |
| `SIGNAGE` | Reusable canvas/textured sign | `title`, `subtitle`, `bgHex`, `fgHex` | Department Signs, Exit Sign, Staff Only Sign |

---

## 2. Composition Examples (Zero Custom Entities Needed)

| Object Definition | Composed Components | `default_properties` (JSONB) |
|---|---|---|
| `REFRIGERATOR` | `COLLIDER`, `OPENABLE`, `CONTAINER`, `INTERACTABLE`, `LEARNING` | `{"temperatureC": 4, "capacity": 48, "doorCount": 2}` |
| `SEAT_CHAIR` | `COLLIDER`, `SEAT` | `{"seatCapacity": 1, "material": "wood"}` |
| `ESPRESSO_MACHINE` | `COLLIDER`, `INTERACTABLE`, `EQUIPMENT`, `ANIMATION`, `AUDIO`, `LEARNING` | `{"supportedDrinks": ["espresso","latte","cappuccino"], "waterCapacityL": 5, "prepTimeSec": 4}` |
| `POS_TERMINAL` | `COLLIDER`, `INTERACTABLE`, `PAYMENT`, `DISPLAY`, `AUDIO`, `LEARNING` | `{"supportsContactless": true, "hasReceiptPrinter": true}` |
| `PRODUCT_SHELF` | `COLLIDER`, `CONTAINER`, `INVENTORY`, `INTERACTABLE`, `LEARNING` | `{"tiers": 4, "doubleSided": true}` |
| `GAS_CYLINDER_12KG` | `COLLIDER`, `INTERACTABLE`, `PICKABLE`, `LEARNING` | `{"weightKg": 12, "tareWeightKg": 13.5, "safetySeal": true}` |
| `CINEMA_KIOSK` | `COLLIDER`, `INTERACTABLE`, `DISPLAY`, `PAYMENT`, `LEARNING` | `{"touchscreen": true, "printsTickets": true}` |

---

## 3. Component Registry & Validation Mechanism

Implemented in `com.lingolife.backend.world.validator.ObjectComponentValidator`:
1. Every `ObjectComponentType` registers a deterministic validation rule (no shop-specific `if/else`!).
2. Validates `schemaVersion >= 1` and checks required keys + value ranges per `ObjectComponentType` (e.g., `INTERACTABLE.radius > 0`, `SEAT.seatCapacity >= 1`, `AUDIO.volume ∈ [0, 1]`, `CONTAINER.maxItems >= 1`, `COLLIDER.shape ∈ {BOX, CYLINDER, SPHERE}`).
3. Rejects invalid configs with `AppException(ErrorCode.INVALID_COMPONENT_CONFIG, detailMessage)` before persistence.
4. `ObjectHierarchyValidator` prevents parent-child cycles by walking `parentInstance` links (rejecting self-parenting or any ancestor loop with `AppException(ErrorCode.CIRCULAR_OBJECT_HIERARCHY)`) and verifies parent and child belong to the same `Scene`.
