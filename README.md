# College Event & Registration Management System

A Node.js + Express backend where college administrators and organizers publish
events and students register for them. Authentication uses JWT and passwords
are hashed with bcrypt.

## Features

- Student / organizer / admin roles with JWT protected routes
- Create, update and cancel events (organizer or admin only)
- Upcoming, past and cancelled event listing
- Search by title or category, filter by category or date
- Registration with duplicate, deadline and capacity checks
- Students can cancel their own registrations
- Organizer dashboard with per event registration counts and seats left
- Attendee search by student name or email
- Input validation with clear error messages and HTTP status codes

## Requirements

- Node.js 18 or newer

## Setup

```bash
npm install
cp .env.example .env      # then edit JWT_SECRET
npm run seed              # optional demo data
npm start                 # http://127.0.0.1:4000
```

`npm run dev` starts the server with `--watch` so it restarts on file changes.

Data is stored in `data/db.json`, which is created automatically. `npm run seed`
replaces it with demo accounts and events.

### Demo accounts

| Role      | Email                | Password    |
| --------- | -------------------- | ----------- |
| admin     | admin@college.edu    | Password123 |
| organizer | organizer@college.edu| Password123 |
| student   | student@college.edu  | Password123 |

## Environment variables

| Variable         | Default                  |
| ---------------- | ------------------------ |
| PORT             | 4000                     |
| HOST             | 127.0.0.1                |
| JWT_SECRET       | dev fallback in config   |
| JWT_EXPIRES_IN   | 1d                       |

## API

All endpoints are under `/api`. Protected routes expect
`Authorization: Bearer <token>`.

### Auth

| Method | Endpoint           | Access | Purpose                          |
| ------ | ------------------ | ------ | -------------------------------- |
| POST   | /api/auth/register | public | Create a student or organizer    |
| POST   | /api/auth/login    | public | Get a JWT                        |
| GET    | /api/auth/me       | any    | Current user profile             |

```bash
curl -X POST http://127.0.0.1:4000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"student@college.edu","password":"Password123"}'
```

### Events

| Method | Endpoint                   | Access            | Purpose                         |
| ------ | -------------------------- | ----------------- | ------------------------------- |
| GET    | /api/events                | public            | List events                     |
| GET    | /api/events/:id            | public            | Event details with seat counts  |
| POST   | /api/events                | organizer, admin  | Create an event                 |
| PUT    | /api/events/:id            | owner, admin      | Update an event                 |
| PATCH  | /api/events/:id/cancel     | owner, admin      | Cancel an event                 |
| DELETE | /api/events/:id            | owner, admin      | Same as cancel                  |
| POST   | /api/events/:id/register   | student           | Register for an event           |
| GET    | /api/events/:id/registrations | owner, admin   | Attendee list                   |

List query parameters:

- `status` – `upcoming` (default), `past`, `cancelled` or `all`
- `search` – matches event title or category
- `category` – exact category name
- `date` – `YYYY-MM-DD`
- `page`, `limit`

Create event body:

```json
{
  "title": "Code Sprint Hackathon",
  "description": "A 24 hour coding marathon for campus problems.",
  "category": "Technical",
  "venue": "Computer Science Lab, Block C",
  "date": "2026-04-18T09:00:00Z",
  "registrationDeadline": "2026-04-14T18:00:00Z",
  "capacity": 50
}
```

### Registrations

| Method | Endpoint                  | Access                            | Purpose                     |
| ------ | ------------------------- | --------------------------------- | --------------------------- |
| GET    | /api/registrations/my     | any logged in user                | Own registrations           |
| DELETE | /api/registrations/:id    | registration owner, event owner   | Cancel a registration       |

### Organizer dashboard

| Method | Endpoint                | Access           | Purpose                              |
| ------ | ----------------------- | ---------------- | ------------------------------------ |
| GET    | /api/organizer/dashboard| organizer, admin | Totals plus registration count per event |
| GET    | /api/organizer/events   | organizer, admin | Own events with seat information     |

## Error format

```json
{ "error": "This event is full, no seats are left" }
```

Field validation errors also include a `details` object:

```json
{
  "error": "Invalid event details",
  "details": { "capacity": "Capacity must be a whole number greater than 0" }
}
```

Common status codes: `400` invalid input, `401` missing or bad token,
`403` wrong role or not the event owner, `404` unknown id, `409` duplicate
registration or full event.

## Project structure

```
src/
  app.js              express app and middleware
  server.js           starts the http server
  config.js           environment configuration
  db.js               json file storage
  controllers/        auth, event, registration, organizer logic
  middleware/         jwt auth and error handling
  routes/             route definitions
  utils/              validation and response helpers
scripts/seed.js       demo data
```
