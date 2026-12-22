# Maple Taxi • local English practice

Run PowerShell 7 in src/be. Java 21, Maven 3, PostgreSQL 17 and optional Ollama are used. The local script creates a separate password-protected loopback cluster in %LOCALAPPDATA%/LingoLife/MapleTaxi on port 55476. It does not use the system service.

```powershell
. ./local.ps1
mvn verify
java -jar target/backend-1.0.jar
```

For managed PostgreSQL set SPRING_DATASOURCE_URL, SPRING_DATASOURCE_USERNAME, SPRING_DATASOURCE_PASSWORD and an independent random TAXI_JWT_SECRET (at least 32 bytes) instead of sourcing the script. TAXI_MAP points to the exported world manifest. TAXI_AI and TAXI_MODEL select a local Ollama instance and model. Warm the configured model before playing. A cold start can exceed the 20 second response timeout. Speech recognition is a separate browser service and may send audio to the browser vendor.

## API

POST /api/taxi/session with X-Maple: 1 creates or reads a guest via a 30 day same-site HttpOnly signed cookie. POST /api/taxi/turn requires that cookie and header and JSON containing revision, event, text, level, meters and next. Events are HAIL, BOARD, SAY, ARRIVE, EXIT, CANCEL. The API rejects stale revision and invalid transitions with 409. A guest wallet starts at 100 virtual dollars. The meter uses 250 cents + 1.5 cents/m + 2 cents/s (up to 900 s), capped at available credit. Cash and card are lesson choices only.

Flyway creates taxi_player (latest trip, wallet in cents and cumulative XP) and taxi_turn (per-revision history, including text and feedback). No audio is stored by the application. Turns are persisted locally until removed by the database owner. Trip updates and history use the same transaction. Ollama handles conversational replies and grammar outside the transaction. The server handles destination and payment commands with deterministic rules. Physics and traveled distance are reported by the client. This local simulator does not provide anti-cheat or real payments.

Stop the local cluster after stopping the API with:
```powershell
& 'C:/Program Files/PostgreSQL/17/bin/pg_ctl.exe' stop -D "$env:LOCALAPPDATA/LingoLife/MapleTaxi/pg"
```

