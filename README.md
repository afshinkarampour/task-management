# Task Management API

A RESTful Task Management API built with **NestJS**, **TypeScript**, **PostgreSQL**, and **Prisma ORM**.

The project demonstrates practical backend development, including authentication, role-based access control, database relationships, input validation, refresh token rotation, API documentation, automated testing, containerization, and continuous integration.

## Features

- **Authentication**
  - User registration and login
  - JWT-based access tokens
  - Refresh token rotation
  - Refresh token storage using SHA-256 hashes
  - Refresh session revocation and token reuse detection
  - HTTP-only refresh token cookies

- **Authorization**
  - Role-based access control with `USER` and `ADMIN` roles
  - Global JWT authentication guard
  - Role-based authorization guard

- **Task Management**
  - Create, retrieve, update, and delete tasks
  - Pagination
  - Filtering by completion status and user ID
  - Search by task fields
  - Sorting by supported fields and sort order

- **User Management**
  - Retrieve users
  - Create users with hashed passwords
  - Admin-only endpoint

- **Validation and Security**
  - Request validation using `class-validator`
  - Rejection of unexpected properties
  - Helmet security headers
  - Rate limiting
  - Centralized exception handling

- **Additional Features**
  - Health check endpoints
  - Structured API responses
  - Request logging
  - Swagger API documentation

## Tech Stack

| Category          | Technologies                                          |
| ----------------- | ----------------------------------------------------- |
| Backend           | Node.js, NestJS, TypeScript                           |
| Database          | PostgreSQL                                            |
| ORM               | Prisma ORM                                            |
| Authentication    | JWT, Passport, bcrypt                                 |
| Validation        | class-validator, class-transformer                    |
| Security          | Helmet, NestJS Throttler                              |
| API Documentation | Swagger / OpenAPI                                     |
| Testing           | Jest, Supertest                                       |
| Containerization  | Docker, Docker Compose                                |
| CI/CD             | GitHub Actions (CI), GitHub Container Registry (GHCR) |

## Database Design

The application uses three main database models:

- **User** — Stores user information, hashed passwords, and roles.
- **Task** — Stores tasks, including title, optional description, completion status, creation date, and the associated user.
- **RefreshSession** — Stores hashed refresh tokens and session information to support token rotation and revocation.

Relationships:

- A user can have multiple tasks.
- A user can have multiple refresh sessions.
- Each task and refresh session belongs to one user.

## Prerequisites

Make sure the following tools are installed:

- Node.js 24 or later
- npm
- PostgreSQL 17
- Docker Desktop (for Docker-based setup)

## Installation and Setup

Clone the repository:

```bash
git clone https://github.com/afshinkarampour/task-management.git
cd task-management
```

Install dependencies:

```bash
npm ci
```

Create a `.env` file in the project root:

```env
PORT=3000
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/task_manager
JWT_SECRET=replace_with_a_secure_random_secret
JWT_REFRESH_SECRET=replace_with_another_secure_random_secret
```

Make sure PostgreSQL is running and the `task_manager` database exists.

Generate the Prisma Client and apply database migrations:

```bash
npx prisma generate
npx prisma migrate deploy
```

Build the application:

```bash
npm run build
```

Start in development mode:

```bash
npm run start:dev
```

To run the compiled application:

```bash
npm run start:prod
```

The API will be available at:

```text
http://localhost:3000
```

## Environment Variables

| Variable             | Description                        |
| -------------------- | ---------------------------------- |
| `PORT`               | Application port (default: `3000`) |
| `DATABASE_URL`       | PostgreSQL connection string       |
| `JWT_SECRET`         | Secret used to sign access tokens  |
| `JWT_REFRESH_SECRET` | Secret used to sign refresh tokens |

Use strong, unique secrets in real deployments. Never commit `.env` files or production credentials.

## Database Migrations

Database migrations are managed with Prisma.

To apply existing migrations:

```bash
npx prisma migrate deploy
```

To create a migration during development:

```bash
npx prisma migrate dev --name migration_name
```

## Running with Docker

The project includes a multi-stage Dockerfile and a Docker Compose configuration.

Create a `.env` file containing the JWT secrets required by Docker Compose:

```env
JWT_SECRET=replace_with_a_secure_random_secret
JWT_REFRESH_SECRET=replace_with_another_secure_random_secret
```

Start the PostgreSQL service:

```bash
docker compose up -d postgres
```

For the manual migration step, configure the host-side `DATABASE_URL` in `.env` to connect to the PostgreSQL service through port `5432`:

```env
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/task_manager
```

Run the migrations from the project root on the host machine:

```bash
npx prisma migrate deploy
```

Build the API image:

```bash
docker build -t task-management-api:local .
```

Start the API container:

```bash
docker compose up -d api
```

Check the application logs:

```bash
docker compose logs -f api
```

**Note:** The API container runs with `NODE_ENV=production`. Secure refresh-token cookies require HTTPS in a real deployment. The provided local Docker setup does not configure HTTPS.

## CI/CD with GitHub Actions

The project uses GitHub Actions to automate continuous integration and Docker image publishing.

The workflow is triggered by:

- Pushes to the `main` branch
- Pull requests targeting the `main` branch

The CI pipeline performs the following steps:

1. Checks out the repository.
2. Sets up Node.js 24 and configures npm dependency caching.
3. Installs dependencies using `npm ci`.
4. Builds the application.
5. Runs ESLint checks.
6. Starts a PostgreSQL service container for testing.
7. Applies database migrations.
8. Runs unit and integration tests.
9. Runs end-to-end (E2E) tests.
10. Builds the Docker image using Docker Buildx.

Docker image publishing is enabled only for pushes to `main`. Pull requests build the image without publishing it.

On successful pushes to `main`, the Docker image is published to GitHub Container Registry (GHCR) with two tags:

- `latest` — identifies the latest published image.
- Commit SHA — identifies the image built from a specific commit.

The published image can be pulled using:

```bash
docker pull ghcr.io/afshinkarampour/task-management:latest
```

To pull a specific commit version:

```bash
docker pull ghcr.io/afshinkarampour/task-management:<commit-sha>
```

The GitHub Actions workflow uses `GITHUB_TOKEN` with the required package permissions to authenticate and publish images to GHCR.

## API Documentation

Swagger documentation is available at:

```text
http://localhost:3000/api
```

The API uses JWT access tokens for authenticated requests. The refresh token is managed through an HTTP-only cookie.

### Main Endpoints

| Method | Endpoint         | Description                 |
| ------ | ---------------- | --------------------------- |
| POST   | `/auth/register` | Register a user             |
| POST   | `/auth/login`    | Authenticate a user         |
| POST   | `/auth/refresh`  | Refresh access token        |
| POST   | `/auth/logout`   | Revoke refresh session      |
| GET    | `/users`         | Retrieve users              |
| POST   | `/users`         | Create a user               |
| GET    | `/users/admin`   | Admin-only endpoint         |
| GET    | `/tasks`         | Retrieve tasks              |
| POST   | `/tasks`         | Create a task               |
| PATCH  | `/tasks/:id`     | Update a task               |
| DELETE | `/tasks/:id`     | Delete a task               |
| GET    | `/health/live`   | Application liveness check  |
| GET    | `/health/ready`  | Application readiness check |

Task endpoints require the `ADMIN` role. User management endpoints require authentication, with the admin endpoint restricted to administrators.

## Testing

The project uses Jest and Supertest for automated testing.

Run unit and integration tests:

```bash
npm test
```

Run end-to-end tests:

```bash
npm run test:e2e
```

Run the build:

```bash
npm run build
```

Run ESLint without automatically modifying files:

```bash
npm run lint:check
```

The `npm run lint` script runs ESLint with automatic fixes (`--fix`).

## Project Structure

```text
task-management/
├── .github/
│   └── workflows/
├── prisma/
│   ├── migrations/
│   └── schema.prisma
├── src/
│   ├── auth/
│   ├── health/
│   ├── prisma/
│   ├── tasks/
│   ├── users/
│   ├── dto/
│   ├── filters/
│   ├── interceptors/
│   └── main.ts
├── test/
├── Dockerfile
├── docker-compose.yml
├── prisma.config.ts
├── package.json
└── README.md
```

## Project Status

This project was developed as a backend engineering portfolio project to practice and demonstrate practical NestJS development, authentication, database integration, automated testing, Docker-based containerization, and continuous integration with GitHub Actions.

Docker images are automatically published to GitHub Container Registry after successful CI runs on pushes to `main`. Automatic deployment to a production server is not currently configured.
