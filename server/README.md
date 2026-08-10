# PulseHR API

REST backend for the PulseHR enterprise employee portal (frontend lives in `D:\zoho`). Built with Node.js, Express, Prisma ORM, and PostgreSQL.

## Requirements

- Node.js 18+
- PostgreSQL (local install; this project targets a user-scope portable install at `C:\pg`)

## Setup

1. Install dependencies and generate the Prisma client:

   ```sh
   npm install
   npm run db:generate
   ```

2. Configure the environment — copy `.env.example` to `.env` and adjust:

   ```env
   DATABASE_URL="postgresql://pulsehr:pulsehr123@localhost:5432/pulsehr?schema=public"
   JWT_SECRET="<change-me>"
   JWT_EXPIRES_IN="7d"
   PORT=4000
   NODE_ENV=development
   CORS_ORIGIN="*"
   ```

3. Create the database schema and seed demo data:

   ```sh
   npm run db:migrate
   npm run db:seed
   ```

## Running

```sh
npm run dev        # dev with watch (tsx)
npm run build      # compile to dist/
npm start          # run compiled build
```

Health check: `GET /api/health`

## Demo accounts (from seed)

| Email                | Password     | Role       |
| -------------------- | ------------ | ---------- |
| employee@company.com | employee123  | EMPLOYEE   |
| hr@company.com       | hr123        | HR         |
| admin@company.com    | admin123     | ADMIN      |

## API

Base URL: `http://localhost:4000/api`. Responses use `{ success: true, data }`; errors use `{ success: false, error: { code, message, details? } }`. Protected routes require `Authorization: Bearer <token>`.

### Auth

| Method | Endpoint       | Access      | Body / Query                                        |
| ------ | -------------- | ----------- | --------------------------------------------------- |
| POST   | `/auth/register` | ADMIN, HR   | `email`, `password` (min 8), `firstName`, `lastName`, `department`, `designation`, `joiningDate?`, `region?`, `role?` (default `EMPLOYEE`) |
| POST   | `/auth/login`  | public      | `email`, `password`                                 |
| GET    | `/auth/me`     | auth        | –                                                   |

### Attendance

| Method | Endpoint            | Access | Notes                                            |
| ------ | ------------------- | ------ | ------------------------------------------------ |
| POST   | `/attendance/check-in`  | auth | 409 if already checked in today                |
| PUT    | `/attendance/check-out` | auth | computes `durationMinutes`; 404/409 guards     |
| GET    | `/attendance/today` | auth    | today's record (may be `null`)                  |
| GET    | `/attendance/my-logs` | auth  | `?month=YYYY-MM` → logs + summary              |
| GET    | `/attendance/all`   | ADMIN, HR | `?date=YYYY-MM-DD` or `?month=YYYY-MM` → team logs |

### Leaves

| Method | Endpoint             | Access    | Body/Query                                        |
| ------ | -------------------- | --------- | ------------------------------------------------- |
| POST   | `/leaves`            | auth      | `type` (`CASUAL\|SICK\|EARNED`), `startDate`, `endDate`, `reason` (5–1000) |
| GET    | `/leaves/my-requests`| auth      | –                                                 |
| GET    | `/leaves/pending`    | ADMIN, HR | –                                                 |
| PATCH  | `/leaves/:id/status` | ADMIN, HR | `status` (`APPROVED\|REJECTED`), `rejectionReason?` |

### Holidays

| Method | Endpoint   | Access | Body/Query                                       |
| ------ | ---------- | ------ | ------------------------------------------------ |
| GET    | `/holidays`| auth   | `?region=`                                       |
| POST   | `/holidays`| ADMIN  | `title`, `date`, `region`, `isOptional?`         |

### Support Tickets

| Method | Endpoint                 | Access    | Body/Query                                          |
| ------ | ------------------------ | --------- | --------------------------------------------------- |
| POST   | `/tickets`               | auth      | `category` (`PAYROLL\|IT_EQUIPMENT\|HR_POLICY\|GENERAL`), `priority?` (default `MEDIUM`), `subject` (3–200), `description` (10–5000) |
| GET    | `/tickets/my-tickets`    | auth      | –                                                   |
| GET    | `/tickets/all`           | ADMIN, HR | `?category=&priority=&status=`                      |
| PATCH  | `/tickets/:id/status`    | ADMIN, HR | `status` (`OPEN\|IN_PROGRESS\|RESOLVED\|CLOSED`), `assignedTo?` |
| POST   | `/tickets/:id/comments`  | auth      | `comment` (1–5000)                                  |

### Employees (directory)

| Method | Endpoint       | Access    | Query                                              |
| ------ | -------------- | --------- | -------------------------------------------------- |
| GET    | `/employees`   | ADMIN, HR | `?search=&department=&page=1&limit=20` (limit ≤ 100) |
| GET    | `/employees/:id` | ADMIN, HR | –                                                  |

## Role matrix

- `EMPLOYEE` — attendance, leaves (own), holidays, tickets (own), comments.
- `HR` — employee directory, leave approvals, ticket management.
- `ADMIN` — everything HR does plus holiday creation and employee registration via `POST /auth/register`.

## Project layout

```
prisma/schema.prisma   models, enums, indexes
prisma/seed.ts         idempotent demo data
src/config/env.ts      env validation (fail-fast)
src/lib/prisma.ts      Prisma client singleton
src/utils/             ApiError, asyncHandler, jwt, password, respond, dates
src/middleware/        auth, role, validate (Zod), errorHandler
src/schemas/           Zod schemas (body/query/params)
src/controllers/       request handlers per module
src/routes/            Express routers mounted under /api
src/app.ts             app wiring (helmet, cors, health, error handling)
src/index.ts           bootstrap + graceful shutdown
```
