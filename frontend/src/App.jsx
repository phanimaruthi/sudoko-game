import { useCallback, useEffect, useMemo, useState } from "react";

const emptyBoard = () => Array.from({ length: 9 }, () => Array(9).fill(0));
const copy = (b) => b.map((row) => [...row]);
const key = (r, c) => `${r}-${c}`;

// Client-side conflict detection for instant feedback while typing
function findConflicts(board) {
  const bad = new Set();
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      const n = board[r][c];
      if (!n) continue;
      for (let i = 0; i < 9; i++) {
        if (i !== c && board[r][i] === n) bad.add(key(r, c));
        if (i !== r && board[i][c] === n) bad.add(key(r, c));
      }
      const br = r - (r % 3), bc = c - (c % 3);
      for (let rr = br; rr < br + 3; rr++)
        for (let cc = bc; cc < bc + 3; cc++)
          if ((rr !== r || cc !== c) && board[rr][cc] === n) bad.add(key(r, c));
    }
  }
  return bad;
}

async function api(path, body) {
  const res = await fetch(`/api${path}`, {
    method: body ? "POST" : "GET",
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) throw new Error(`Request failed (${res.status})`);
  return res.json();
}

function formatTime(s) {
  const m = String(Math.floor(s / 60)).padStart(2, "0");
  return `${m}:${String(s % 60).padStart(2, "0")}`;
}

export default function App() {
  const [gameId, setGameId] = useState(null);
  const [puzzle, setPuzzle] = useState(emptyBoard());
  const [board, setBoard] = useState(emptyBoard());
  const [selected, setSelected] = useState(null);
  const [difficulty, setDifficulty] = useState("easy");
  const [wrong, setWrong] = useState(new Set());
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [solved, setSolved] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [hintsUsed, setHintsUsed] = useState(0);

  const conflicts = useMemo(() => findConflicts(board), [board]);

  const newGame = useCallback(async (level) => {
    setLoading(true);
    setMessage("");
    try {
      const data = await api(`/new?difficulty=${level}`);
      setGameId(data.game_id);
      setPuzzle(data.puzzle);
      setBoard(copy(data.puzzle));
      setSelected(null);
      setWrong(new Set());
      setSolved(false);
      setSeconds(0);
      setHintsUsed(0);
    } catch {
      setMessage("Could not reach the backend. Is it running on port 8001?");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    newGame("easy");
  }, [newGame]);

  // Timer
  useEffect(() => {
    if (!gameId || solved) return;
    const t = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [gameId, solved]);

  const setCell = useCallback(
    (r, c, value) => {
      if (solved || puzzle[r][c] !== 0) return;
      setBoard((b) => {
        const next = copy(b);
        next[r][c] = value;
        return next;
      });
      setWrong((w) => {
        const next = new Set(w);
        next.delete(key(r, c));
        return next;
      });
      setMessage("");
    },
    [puzzle, solved]
  );

  // Auto-check when the board is full
  useEffect(() => {
    if (!gameId || solved || board.some((row) => row.includes(0))) return;
    api("/check", { game_id: gameId, board }).then((res) => {
      if (res.solved) {
        setSolved(true);
        setMessage(`🎉 Solved in ${formatTime(seconds)}!`);
      } else {
        setWrong(new Set(res.wrong.map(([r, c]) => key(r, c))));
        setMessage("Board is full but some cells are wrong.");
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [board, gameId]);

  // Keyboard controls
  useEffect(() => {
    const onKey = (e) => {
      if (!selected) return;
      const [r, c] = selected;
      if (/^[1-9]$/.test(e.key)) setCell(r, c, Number(e.key));
      else if (["Backspace", "Delete", "0"].includes(e.key)) setCell(r, c, 0);
      else if (e.key === "ArrowUp") setSelected([(r + 8) % 9, c]);
      else if (e.key === "ArrowDown") setSelected([(r + 1) % 9, c]);
      else if (e.key === "ArrowLeft") setSelected([r, (c + 8) % 9]);
      else if (e.key === "ArrowRight") setSelected([r, (c + 1) % 9]);
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selected, setCell]);

  const check = async () => {
    const res = await api("/check", { game_id: gameId, board });
    setWrong(new Set(res.wrong.map(([r, c]) => key(r, c))));
    if (res.solved) {
      setSolved(true);
      setMessage(`🎉 Solved in ${formatTime(seconds)}!`);
    } else if (res.wrong.length) {
      setMessage(`${res.wrong.length} incorrect cell(s) highlighted.`);
    } else {
      setMessage("Looking good so far! ✅");
    }
  };

  const hint = async () => {
    const res = await api("/hint", { game_id: gameId, board });
    if (res.row === null) return;
    setCell(res.row, res.col, res.value);
    setSelected([res.row, res.col]);
    setHintsUsed((h) => h + 1);
  };

  const solve = async () => {
    const res = await api(`/solution/${gameId}`);
    setBoard(res.solution);
    setWrong(new Set());
    setSolved(true);
    setMessage("Here's the solution.");
  };

  const reset = () => {
    setBoard(copy(puzzle));
    setWrong(new Set());
    setSolved(false);
    setMessage("");
  };

  const selValue = selected ? board[selected[0]][selected[1]] : 0;

  const cellClass = (r, c) => {
    const classes = ["cell"];
    const given = puzzle[r][c] !== 0;
    classes.push(given ? "given" : "user");
    if (c % 3 === 2 && c !== 8) classes.push("border-right");
    if (r % 3 === 2 && r !== 8) classes.push("border-bottom");
    if (selected) {
      const [sr, sc] = selected;
      const sameBox =
        Math.floor(sr / 3) === Math.floor(r / 3) && Math.floor(sc / 3) === Math.floor(c / 3);
      if (sr === r && sc === c) classes.push("selected");
      else if (sr === r || sc === c || sameBox) classes.push("related");
      if (selValue && board[r][c] === selValue && !(sr === r && sc === c)) classes.push("same");
    }
    if (!given && (conflicts.has(key(r, c)) || wrong.has(key(r, c)))) classes.push("error");
    return classes.join(" ");
  };

  return (
    <div className="app">
      <h1>Sudoku</h1>

      <div className="toolbar">
        <select value={difficulty} onChange={(e) => setDifficulty(e.target.value)}>
          <option value="easy">Easy</option>
          <option value="medium">Medium</option>
          <option value="hard">Hard</option>
        </select>
        <button onClick={() => newGame(difficulty)} disabled={loading}>
          {loading ? "Generating…" : "New Game"}
        </button>
        <span className="stats">
          ⏱ {formatTime(seconds)} · Hints: {hintsUsed}
        </span>
      </div>

      <div className={`board ${solved ? "solved" : ""}`}>
        {board.map((row, r) =>
          row.map((n, c) => (
            <div key={key(r, c)} className={cellClass(r, c)} onClick={() => setSelected([r, c])}>
              {n || ""}
            </div>
          ))
        )}
      </div>

      <div className="numpad">
        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
          <button key={n} onClick={() => selected && setCell(selected[0], selected[1], n)}>
            {n}
          </button>
        ))}
        <button className="erase" onClick={() => selected && setCell(selected[0], selected[1], 0)}>
          ⌫
        </button>
      </div>

      <div className="actions">
        <button onClick={check} disabled={!gameId || solved}>Check</button>
        <button onClick={hint} disabled={!gameId || solved}>Hint</button>
        <button onClick={reset} disabled={!gameId}>Reset</button>
        <button onClick={solve} disabled={!gameId || solved}>Solve</button>
      </div>

      <p className="message">{message}</p>
      <p className="help">Click a cell, then type 1–9 or use the pad. Arrow keys move, Backspace clears.</p>
    </div>
  );
}
