# BriefReady

BriefReady is an MVP for turning client project requests into structured project briefs. The repository keeps its React frontend and ASP.NET Core API independent. The API uses a rule-based analyser and verifies every non-missing evidence quote against the original request using exact, ordinal substring matching.

## Requirements

- Node.js 20.19+ or 22.12+
- .NET 10 SDK

## Run the frontend

From the repository root:

```powershell
cd frontend
npm install
Copy-Item .env.example .env.local
npm run dev
```

Open the Vite URL shown in the terminal (normally `http://localhost:5173`).
Set `VITE_API_BASE_URL` in `frontend/.env.local` if the API uses a different URL. Restart Vite after changing the value.

To create a production build:

```powershell
npm run build
```

## Run backend tests

From the repository root:

```powershell
dotnet test backend.Tests\ProjectAnalyser.Api.Tests.csproj
```

## Run the backend

In a separate terminal, from the repository root:

```powershell
cd backend
dotnet run
```

The API listens at `http://localhost:5000`. Its health endpoint returns JSON:

```powershell
Invoke-RestMethod http://localhost:5000/health
```

Expected response:

```json
{
  "status": "healthy"
}
```

The request analysis endpoint accepts `POST http://localhost:5000/api/analysis/analyse` with JSON such as:

```json
{
  "originalRequest": "We need a responsive website with search and account login, delivered by October 30, 2026."
}
```

The endpoint returns a structured analysis response. Empty requests and requests under 30 non-whitespace characters return a validation problem with a helpful message.

The API's `Cors:AllowedOrigins` setting in `backend/appsettings.json` permits the Vite development origin (`http://localhost:5173`). Update that setting if the frontend uses a different origin.

Required project decisions for the rule-based analyser are configured in `backend/appsettings.json` under `Analysis:RequiredDecisions`. Each entry specifies a category, the decision to check, and an evidence regular expression. Add or adjust entries there to tailor which missing decisions the API reports.

## Run frontend tests

From `frontend/`: `npm test`. With the backend running, `npm run test:e2e` checks the core flow against the labelled requests in `samples/requests.json`.

Deployment steps are in `docs/DEPLOY.md`; the demo script is in `docs/DEMO.md`.

## Project layout

```text
frontend/   React, TypeScript, Vite, and Tailwind CSS
backend/    ASP.NET Core Web API and health endpoint
```
