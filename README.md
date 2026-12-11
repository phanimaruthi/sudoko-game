# Sudoku Game

A simple Sudoku game with a Python (FastAPI) backend and a React (Vite) frontend.

```
backend/    FastAPI server: puzzle generation, checking, hints, solutions
frontend/   React app: the game board and controls
```

## Run with Docker

From the project root, build and start both services:

```bash
docker compose up --build
```

Open http://localhost:8080. The frontend container serves the built app and
forwards API requests to the backend container. To stop the services, press
Ctrl+C, then run `docker compose down`.

## Run the backend

```bash
cd backend
python -m venv venv
venv\Scripts\activate        # macOS/Linux: source venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8001
```

API docs: http://127.0.0.1:8001/docs

## Run the frontend

In a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5173. Vite proxies `/api` requests to the backend on port 8001.

## API

| Method | Endpoint                         | Description                                      |
| ------ | -------------------------------- | ------------------------------------------------ |
| GET    | `/api/new?difficulty=easy`       | New puzzle (`easy`, `medium`, `hard`)            |
| POST   | `/api/check`                     | `{game_id, board}` → wrong cells, solved status  |
| POST   | `/api/hint`                      | `{game_id, board}` → one correct cell            |
| GET    | `/api/solution/{game_id}`        | Full solution                                    |

## Features

- Puzzles generated with a guaranteed unique solution
- Three difficulty levels
- Live conflict highlighting, row/column/box and same-number highlighting
- Keyboard (1–9, arrows, Backspace) and on-screen number pad
- Check, Hint, Reset, Solve, and a timer
