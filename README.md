# Taskboard

A small three-tier site used as the Proof of Concept for the CI/CD pipeline.

- `frontend/`  React (Vite) built to static files and served by nginx
- `backend/`   Node.js + Express REST API
- database     PostgreSQL

## Run locally

    docker compose up --build

Open http://localhost:8080

## Run the backend tests

    cd backend
    npm ci
    npm test

## API

| Method | Path             | What it does                         |
|--------|------------------|--------------------------------------|
| GET    | /api/health      | Server and database status           |
| GET    | /api/tasks       | List tasks                           |
| POST   | /api/tasks       | Create a task `{ "title": "..." }`   |
| PATCH  | /api/tasks/:id   | Change `status` (todo/doing/done)    |
| DELETE | /api/tasks/:id   | Delete a task                        |
