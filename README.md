# FilterAI – Full Stack via Docker

## Quickstart
- Copy env files: `cp server/.env.example server/.env` and `cp web/.env.example web/.env`, then fill in secrets (Clerk, Gemini, etc.).
- Build & run everything: `docker compose up --build`
- Apps: web at http://localhost:3000, API at http://localhost:8000, Redis at 6379.

## Local Data
- SQLite lives in `./server/data` (mounted to `/app/data`).
- Uploaded videos live in `./server/storage` (mounted to `/app/storage`).
Both folders stay on the host so containers can be rebuilt without losing data.

## Migrations
- Run migrations in the API container (uses env from `server/.env`):  
  `docker compose run --rm api alembic upgrade head`

## Notes
- Hot reload: FastAPI runs `uvicorn --reload` with the repo mounted; Next.js runs `pnpm dev` with `/app/node_modules` kept inside the container.
- API base URLs: browser hits `http://localhost:8000` (`NEXT_PUBLIC_API_BASE_URL`), server-side Next.js uses `http://api:8000` (`API_BASE_URL_INTERNAL`).

## Troubleshooting
- Ports busy (3000/8000/6379): stop other services or change the published ports in `docker-compose.yml`.
- Permission errors writing to `server/data` or `server/storage`: `sudo chown -R $(id -u):$(id -g) server/data server/storage`.
- Missing env values (.env files not found): copy the provided `.env.example` files and set required keys.
- Web cannot reach API: ensure containers are running and the env vars above point to the correct hosts.
