# Linden House hotel application

## Set up the Windows project

The package has this layout.

```text
muhikira-project/
  hotel-backend/
  hotel-frontend/
  Start-Hotel.ps1
  WINDOWS-SETUP.md
  hotel-dashboard-preview.html
```

The ZIP contains the original backend source and the new frontend. If you already have `C:\Users\imuhi\OneDrive\Desktop\muhikira-project\hotel-backend`, keep that folder. Extract the ZIP into a temporary directory and copy only `hotel-frontend`, `Start-Hotel.ps1`, and the optional guide and preview into your existing `muhikira-project` folder.

## Run the connected application

Install Java 25, Maven 3.9+, Node.js 24, and Docker Desktop with Compose. Start Docker Desktop, then use PowerShell.

```powershell
Set-Location "C:\Users\imuhi\OneDrive\Desktop\muhikira-project"
.\Start-Hotel.ps1
```

Open [http://127.0.0.1:5173](http://127.0.0.1:5173) once Vite reports ready. The launcher starts PostgreSQL and Kafka, builds both Java services, seeds 250 rooms of sample capacity for 90 days, and opens the frontend in **Local backend** mode. Run with `-SkipSeed` to keep an existing inventory without adding sample dates. Existing inventory rows are preserved when seed is enabled.

Try **New reservation**, select a stay and check availability, then confirm a room. The Reservations service writes the booking to PostgreSQL and sends an event through Kafka. The Arrivals service lists the booking under its arrival date. A just-submitted booking appears immediately in the current session. Refresh the Arrivals view to read the persisted Kafka projection.

The Java service logs are in `hotel-backend\target`. The launcher stops its Java processes on exit. Docker data remains available. To stop the local containers, run `docker compose down` from `hotel-backend`.

## Preview and limits

Open `hotel-dashboard-preview.html` to explore a standalone demo with sample data. The connected frontend runs through Vite's local API proxy, which routes requests to ports 8081 and 8082. No change to the Java backend's CORS settings is required.

Live mode supports availability, reservation creation, and arrivals. Guest names use demo records or live reservation references because the backend has no guest profile service. Check-in, housekeeping, departures, and the restaurant, bar, pool, gym, parking, and safe-box workflows require additional backend services. The hotel services directory shows sample hours and locations. The project is intended for local development.

Photo from [Unsplash](https://images.unsplash.com/photo-1566073771259-6a8506099945).
