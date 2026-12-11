"""Sudoku puzzle generation and solving logic."""
import random

Board = list[list[int]]

# Number of givens (pre-filled cells) left on the board per difficulty
DIFFICULTY_CLUES = {"easy": 40, "medium": 32, "hard": 26}


def is_valid(board: Board, row: int, col: int, num: int) -> bool:
    """Return True if `num` can be placed at (row, col) without conflicts."""
    for i in range(9):
        if board[row][i] == num and i != col:
            return False
        if board[i][col] == num and i != row:
            return False
    br, bc = 3 * (row // 3), 3 * (col // 3)
    for r in range(br, br + 3):
        for c in range(bc, bc + 3):
            if board[r][c] == num and (r, c) != (row, col):
                return False
    return True


def _find_empty(board: Board):
    for r in range(9):
        for c in range(9):
            if board[r][c] == 0:
                return r, c
    return None


def solve(board: Board, randomize: bool = False) -> bool:
    """Solve the board in place with backtracking. Returns True if solved."""
    empty = _find_empty(board)
    if not empty:
        return True
    r, c = empty
    nums = list(range(1, 10))
    if randomize:
        random.shuffle(nums)
    for n in nums:
        if is_valid(board, r, c, n):
            board[r][c] = n
            if solve(board, randomize):
                return True
            board[r][c] = 0
    return False


def count_solutions(board: Board, limit: int = 2) -> int:
    """Count solutions up to `limit` (used to guarantee a unique solution)."""
    empty = _find_empty(board)
    if not empty:
        return 1
    r, c = empty
    total = 0
    for n in range(1, 10):
        if is_valid(board, r, c, n):
            board[r][c] = n
            total += count_solutions(board, limit)
            board[r][c] = 0
            if total >= limit:
                break
    return total


def generate(difficulty: str = "easy") -> tuple[Board, Board]:
    """Generate a (puzzle, solution) pair with a unique solution."""
    clues = DIFFICULTY_CLUES.get(difficulty, DIFFICULTY_CLUES["easy"])

    solution = [[0] * 9 for _ in range(9)]
    solve(solution, randomize=True)

    puzzle = [row[:] for row in solution]
    cells = [(r, c) for r in range(9) for c in range(9)]
    random.shuffle(cells)

    filled = 81
    for r, c in cells:
        if filled <= clues:
            break
        backup = puzzle[r][c]
        puzzle[r][c] = 0
        if count_solutions([row[:] for row in puzzle]) != 1:
            puzzle[r][c] = backup  # removing breaks uniqueness, put it back
        else:
            filled -= 1

    return puzzle, solution


def find_conflicts(board: Board) -> list[list[int]]:
    """Return [row, col] of every filled cell that violates Sudoku rules."""
    conflicts = []
    for r in range(9):
        for c in range(9):
            n = board[r][c]
            if n and not is_valid(board, r, c, n):
                conflicts.append([r, c])
    return conflicts
