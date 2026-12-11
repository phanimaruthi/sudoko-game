"""FastAPI server for the Sudoku game."""
import random
import uuid

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, field_validator

from sudoku import find_conflicts, generate

app = FastAPI(title="Sudoku API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# In-memory store: game_id -> {"puzzle": board, "solution": board}
GAMES: dict[str, dict] = {}
MAX_GAMES = 1000


class BoardRequest(BaseModel):
    game_id: str
    board: list[list[int]]

    @field_validator("board")
    @classmethod
    def check_shape(cls, board):
        if len(board) != 9 or any(len(row) != 9 for row in board):
            raise ValueError("board must be 9x9")
        if any(not 0 <= n <= 9 for row in board for n in row):
            raise ValueError("cell values must be 0-9")
        return board


def get_game(game_id: str) -> dict:
    game = GAMES.get(game_id)
    if not game:
        raise HTTPException(status_code=404, detail="Game not found")
    return game


@app.get("/api/new")
def new_game(difficulty: str = "easy"):
    if difficulty not in ("easy", "medium", "hard"):
        raise HTTPException(status_code=400, detail="Invalid difficulty")
    puzzle, solution = generate(difficulty)
    if len(GAMES) >= MAX_GAMES:
        GAMES.pop(next(iter(GAMES)))  # drop the oldest game
    game_id = uuid.uuid4().hex
    GAMES[game_id] = {"puzzle": puzzle, "solution": solution}
    return {"game_id": game_id, "puzzle": puzzle, "difficulty": difficulty}


@app.post("/api/check")
def check(req: BoardRequest):
    game = get_game(req.game_id)
    solution = game["solution"]
    wrong = [
        [r, c]
        for r in range(9)
        for c in range(9)
        if req.board[r][c] and req.board[r][c] != solution[r][c]
    ]
    complete = all(n for row in req.board for n in row)
    return {
        "conflicts": find_conflicts(req.board),
        "wrong": wrong,
        "complete": complete,
        "solved": complete and not wrong,
    }


@app.post("/api/hint")
def hint(req: BoardRequest):
    game = get_game(req.game_id)
    solution = game["solution"]
    candidates = [
        (r, c)
        for r in range(9)
        for c in range(9)
        if req.board[r][c] != solution[r][c]
    ]
    if not candidates:
        return {"row": None, "col": None, "value": None}
    r, c = random.choice(candidates)
    return {"row": r, "col": c, "value": solution[r][c]}


@app.get("/api/solution/{game_id}")
def solution(game_id: str):
    return {"solution": get_game(game_id)["solution"]}
