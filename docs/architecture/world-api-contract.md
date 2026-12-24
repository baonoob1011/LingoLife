# LifeLingo 3D World API Contract

> Base path: `/api/world`
> All endpoints return the standard `ApiResponse<T>` envelope via `BaseController` (`ok()`, `created()`, `message()`) and use `AppException` + `GlobalExceptionHandler` for errors.
> Designed for **lazy loading** and **spatial chunk loading** — never fetches the entire city and all interiors in one payload.

---

## 1. World & Spatial Zone / Chunk Endpoints

| Method | Endpoint | Description | Query / Path Params |
|---|---|---|---|
| `GET` | `/api/world/worlds` | List active worlds (`maple-city`, etc.) | — |
| `GET` | `/api/world/worlds/{worldCode}` | Get world metadata, bounds, coordinate system, and player spawn | `worldCode` (e.g. `maple-city`) |
| `GET` | `/api/world/worlds/{worldCode}/zones` | List districts/chunks for a world (supports chunk window filtering for lazy loading) | Optional `minChunkX`, `maxChunkX`, `minChunkZ`, `maxChunkZ` |

---

## 2. Building Endpoints

| Method | Endpoint | Description | Query / Path Params |
|---|---|---|---|
| `GET` | `/api/world/worlds/{worldCode}/buildings` | List buildings in a world, optionally filtered by `zoneCode`, `chunkX` & `chunkZ`, or `buildingTypeCode` | `zoneCode`, `chunkX`, `chunkZ`, `buildingTypeCode` |
| `GET` | `/api/world/buildings/{buildingCode}` | Get full building details: transform, dimensions, exterior asset, floors, entrances, and linked interior scenes | `buildingCode` (e.g. `cafe`, `market`, `hotel`) |
| `POST` | `/api/world/buildings` | Create a new data-driven building without schema changes (admin/content) | `CreateBuildingRequest` |

---

## 3. Scene, Objects, Interactions & Transitions Endpoints (Lazy Loaded per Scene)

| Method | Endpoint | Description | Query / Path Params |
|---|---|---|---|
| `GET` | `/api/world/scenes/{sceneCode}` | Load a single scene (outdoor or interior): bounds, shell asset, ambient config, zones, spawn points, and transitions | `sceneCode` (e.g. `cafe-interior`, `cinema-lobby`) |
| `GET` | `/api/world/scenes/{sceneCode}/objects` | Load placed `ObjectInstance`s in a scene (with resolved `ObjectDefinition`, `Asset`, `ObjectComponent`s, `ObjectInteraction`s, and optional player-scoped `ObjectState`s) | Optional `zoneCode`, `playerId` |
| `GET` | `/api/world/scenes/{sceneCode}/transitions` | Load active `SceneTransition`s originating from a scene | `sceneCode` |
| `POST` | `/api/world/scenes/{sceneCode}/objects` | Place a new `ObjectInstance` (validates parent-child hierarchy to prevent cycles) | `CreateObjectInstanceRequest` |
| `PATCH` | `/api/world/objects/{instanceCode}/state` | Persist a discrete `ObjectState` update (never called per frame) | `UpdateObjectStateRequest` |

---

## 4. Reusable Catalog Endpoints (Definitions & Interactions)

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/world/object-definitions` | List reusable `ObjectDefinition`s with their `ObjectComponent`s and `Asset` |
| `POST` | `/api/world/object-definitions` | Register a new reusable `ObjectDefinition` + validated `ObjectComponent`s |
| `GET` | `/api/world/interactions` | List reusable `InteractionDefinition`s (`OPEN`, `BUY`, `SIT`, `INSPECT`, `TALK`, etc.) |

---

## 5. Example Response Payload (`GET /api/world/scenes/cafe-interior/objects`)

```json
{
  "success": true,
  "status": 200,
  "code": "OK",
  "message": "OK",
  "data": [
    {
      "id": 10,
      "code": "cafe-espresso-machine",
      "name": "Espresso Machine",
      "sceneCode": "cafe-interior",
      "zoneCode": "cafe-main-bar",
      "parentInstanceCode": "cafe-bar-counter",
      "coordinateSpace": "SCENE",
      "transform": {
        "positionX": -1.38, "positionY": 1.5, "positionZ": -8.0,
        "rotationX": 0.0, "rotationY": 0.0, "rotationZ": 0.0,
        "scaleX": 1.0, "scaleY": 1.0, "scaleZ": 1.0
      },
      "definition": {
        "code": "ESPRESSO_MACHINE",
        "name": "Espresso Machine",
        "categoryCode": "EQUIPMENT",
        "assetUri": "procedural://cafe/espresso-machine",
        "defaultProperties": { "supportedDrinks": ["espresso", "latte", "cappuccino"] }
      },
      "components": [
        { "componentType": "COLLIDER", "schemaVersion": 1, "config": { "shape": "BOX", "size": [0.9, 0.7, 0.6] } },
        { "componentType": "INTERACTABLE", "schemaVersion": 1, "config": { "radius": 2.4, "gazeRequired": true, "inputKey": "E" } },
        { "componentType": "LEARNING", "schemaVersion": 1, "config": { "englishTerm": "Espresso Machine", "vietnameseMeaning": "May pha ca phe espresso", "cefrLevel": "A2" } }
      ],
      "interactions": [
        { "code": "INSPECT", "actionType": "INSPECT", "displayLabel": "Inspect Espresso Machine", "radius": 2.4, "vocabularyKey": "espresso-machine", "xpReward": 10 }
      ]
    }
  ]
}
```
