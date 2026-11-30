# Blue/green deployment and rollback

This is a self-hosted Docker Compose deployment. It runs the Angular site, PostgreSQL, and two API slots behind Nginx. Only Nginx exposes port 80; the database and APIs stay on the private Compose network.

1. Build the Angular site from the repository root with `frontend/node_modules/.bin/ng.cmd build`.
2. Copy `.env.example` to `deploy/blue-green/.env`; set a unique database password, a 48-byte random `JWT_SECRET`, and the exact HTTPS site origin for CORS. Keep `.env` private.
3. Start the database, proxy, and initial API slot with `docker compose --env-file deploy/blue-green/.env -f deploy/blue-green/compose.yaml up -d --build db api-blue web`.
4. To deploy a new build to the inactive slot, rebuild that slot and switch only after its health endpoint passes: `powershell -ExecutionPolicy Bypass -File deploy/blue-green/switch.ps1 -Slot green` (alternate blue/green for each release).
5. Roll back by running the same script with the previously active slot. The script health-checks the candidate, validates Nginx, and restores the prior upstream if reload fails.

Flyway changes in this release add UUIDs, role data, and indexes without deleting the existing numeric keys or rows. Keep future database migrations backward-compatible with both app versions while both slots share PostgreSQL. Take a database backup before schema changes. Configure the host's TLS termination and monitoring alerts for `/actuator/health`, HTTP 5xx, and sustained 429 responses. Rate limits are per API process and should be moved to shared storage before scaling beyond one active slot.
