# Demo Shop: the app the guidebook tests

A small web shop with a UI, a REST API and a PostgreSQL database. It runs as three copies, QA, Staging and UAT, each with its own database, plus Mailpit, a local mail catcher. All data is fake, and payments are simulated: no real card is ever charged, and the app keeps only the last 4 digits.

## Start it

You need Docker Desktop (or Docker Engine with the Compose plugin).

```bash
cp .env.example .env        # then edit .env and put your own random values in it
docker compose up -d --build
```

Check that it's up:

```bash
curl http://localhost:3001/health      # {"status":"ok","env":"qa","db":"up"}
```

| What | Address |
|---|---|
| QA shop | http://localhost:3001 |
| Staging shop | http://localhost:3002 |
| UAT shop | http://localhost:3003 |
| QA / Staging / UAT database | localhost:5433 / 5434 / 5435 |
| Mailpit inbox (emails from Phase 17) | http://localhost:8025 |

Every port is bound to `127.0.0.1`, so only your own computer can reach them.

## Accounts

| Role | Email | Password |
|---|---|---|
| Shopper | `shopper@demo.test` | `Passw0rd!` |
| Admin | `admin@demo.test` | `Admin123!` |

The tests read these passwords from the environment variables `SHOPPER_PASSWORD` and `ADMIN_PASSWORD`. They never live in the test code.

## The database user for tests

Each environment has a read-only user, `qa_reader`, `staging_reader` or `uat_reader`. Its password is `READER_PASSWORD` in your `.env`. Pass it to the tests as `DB_PASSWORD`:

```bash
export DB_PASSWORD='<READER_PASSWORD from .env>'
```

## Test data API

This API is switched on in all three demo environments. A real production-like environment would switch it off.

| Request | Does |
|---|---|
| `POST /api/test-data/shoppers` | Creates a fresh shopper for one test |
| `DELETE /api/test-data/shoppers/:email` | Deletes that shopper again |
| `POST /api/test-data/reset` | Resets product stock and the seed users' carts |

To reset one environment:

```bash
curl -X POST http://localhost:3001/api/test-data/reset
```

## Stop, restart, wipe

```bash
docker compose down          # stop; the data stays
docker compose up -d         # start again
docker compose down -v       # stop and delete all data (the seed data comes back on the next start)
```

## Files

- `server.js`: the API and the pages (Express 5)
- `pages.js`, `public/`: the HTML, CSS and browser scripts
- `db/init.sql`: tables, the read-only user and the seed data
- `docker-compose.yml`: the three environments and Mailpit
- `.env.example`: a template. Never commit your `.env`.
