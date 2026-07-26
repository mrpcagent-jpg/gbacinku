# GBACINKU Node.js + PostgreSQL Backend

## What changed
- Replaced the file-based JSON store with a PostgreSQL-backed Node.js API.
- Added a database bootstrap layer and farmer CRUD routes.
- Preserved the existing `/api/farmers` contract so the mobile app can continue using it.

## Prerequisites
- Node.js 18+
- PostgreSQL database
- A `DATABASE_URL` environment variable

## Setup
1. Install dependencies:
   ```bash
   cd server
   npm install
   ```
2. Create a PostgreSQL database, for example:
   ```bash
   createdb gbacinku
   ```
3. Copy the example environment file and update the database URL:
   ```bash
   copy .env.example .env
   ```
4. Start the server:
   ```bash
   npm start
   ```

## Environment
Create a `.env` file in the `server` directory with:
```env
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/gbacinku
PORT=4000
```

## API Endpoints
- `GET /api/health`
- `GET /api/farmers`
- `POST /api/farmers`
- `GET /api/farmers/:id`
- `PUT /api/farmers/:id`
- `DELETE /api/farmers/:id`
