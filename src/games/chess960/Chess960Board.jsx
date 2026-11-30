import { useRef } from "react";

/*
 * Chess960Board: simple, saaf board (site ki green + gold theme).
 * Props:
 *   board { e4: {type, color} }, lastMove, selected, targets (normal moves),
 *   castleTargets (rook ke squares, jinpe king le jaane se castling hoti hai),
 *   checkSquare, flipped, onSquareClick
 */

const FILES = "abcdefgh";

const PATHS = {
  p: ["M50 16a13 13 0 1 0 .01 0z", "M37 49h26v7H37z", "M41 57h18c7 9 11 19 12 29H29c1-10 5-20 12-29z"],
  r: ["M28 18h9v9h8v-9h10v9h8v-9h9v26H28z", "M32 46h36l-3 38H35z"],
  b: ["M50 5a5 5 0 1 0 .01 0z", "M50 15c11 8 17 20 13 30-2 5-7 8-13 8s-11-3-13-8c-4-10 2-22 13-30z", "M36 55h28v6H36z", "M40 62h20c6 8 9 14 10 24H30c1-10 4-16 10-24z"],
  n: ["M29 84c2-16 5-26 12-35-7-4-11-11-10-19 2-9 9-15 17-17l3 8c14 1 23 11 25 25l1 12c-9 1-15-2-20-7 0 10 4 18 12 27v6z"],
  q: ["M30 40L22 16l15 14 7-18 6 20 6-20 7 18 15-14-8 24z", "M34 44h32q6 22 9 42H25q3-20 9-42z"],
  k: ["M46 3h8v9h9v8h-9v9h-8v-9h-9v-8h9z", "M32 33h36l4 10H28z", "M34 45h32q7 21 9 41H25q2-20 9-41z"],
};
const BASE = "M22 86h56v8H22z";

function disp(sq, flipped) {
  const f = sq.charCodeAt(0) - 97;
  const r = Number(sq[1]);
  return { col: flipped ? 7 - f : f, row: flipped ? r - 1 : 8 - r };
}

/* Har piece ko id do, taaki move hone pe slide kare */
function usePieceIds(board, lastMove) {
  const store = useRef({ key: "", prev: new Map(), pieces: [], nextId: 1 });
  const st = store.current;
  const key =
    Object.keys(board)
      .filter((sq) => board[sq])
      .map((sq) => sq + board[sq].color + board[sq].type)
      .sort()
      .join(",") +
    "|" +
    (lastMove ? lastMove.from + lastMove.to : "");

  if (st.key !== key) {
    const next = new Map();
    const pieces = [];
    Object.keys(board).forEach((sq) => {
      const p = board[sq];
      if (!p) return;
      let id = null;
      const old = st.prev.get(sq);
      const isDest = lastMove && lastMove.to === sq && lastMove.from !== sq;
      if (isDest) {
        const mover = st.prev.get(lastMove.from);
        if (mover && mover.color === p.color && mover.type === p.type) id = mover.id;
      } else if (old && old.type === p.type && old.color === p.color) {
        id = old.id;
      }
      if (id === null) id = st.nextId++;
      next.set(sq, { id, type: p.type, color: p.color });
      pieces.push({ id, sq, type: p.type, color: p.color });
    });
    st.prev = next;
    st.pieces = pieces;
    st.key = key;
  }
  return st.pieces;
}

export default function Chess960Board({
  board,
  lastMove = null,
  selected = null,
  targets = [],
  castleTargets = [],
  checkSquare = null,
  flipped = false,
  onSquareClick,
}) {
  const pieces = usePieceIds(board, lastMove);
  const occupied = new Set(Object.keys(board).filter((sq) => board[sq]));
  const targetSet = new Set(targets);
  const castleSet = new Set(castleTargets);

  const squares = [];
  for (let i = 0; i < 64; i++) {
    const row = i >> 3;
    const col = i & 7;
    const name = FILES[flipped ? 7 - col : col] + (flipped ? row + 1 : 8 - row);
    const cls = ["c9-sq", (row + col) % 2 ? "d" : "l"];
    if (selected === name) cls.push("sel");
    if (checkSquare === name) cls.push("chk");
    if (lastMove && (lastMove.from === name || lastMove.to === name)) cls.push("last");
    if (castleSet.has(name)) cls.push("castle");
    else if (targetSet.has(name)) cls.push(occupied.has(name) ? "cap" : "dot");
    squares.push(
      <div key={name} className={cls.join(" ")} onClick={() => onSquareClick && onSquareClick(name)} />
    );
  }

  return (
    <div className="c9-board">
      <div className="c9-inner">
        <div className="c9-sqs">{squares}</div>
        <div className="c9-layer">
          {pieces.map((p) => {
            const { col, row } = disp(p.sq, flipped);
            return (
              <div
                key={p.id}
                className={`c9-pc ${p.color}`}
                style={{ transform: `translate(${col * 100}%,${row * 100}%)` }}
              >
                <svg viewBox="0 0 100 100" aria-hidden="true">
                  {PATHS[p.type].map((d) => (
                    <path key={d} d={d} />
                  ))}
                  <path d={BASE} />
                </svg>
              </div>
            );
          })}
        </div>
      </div>
      {/* a-h aur 1-8 ke labels */}
      <div className="c9-files" aria-hidden="true">
        {(flipped ? [...FILES].reverse() : [...FILES]).map((f) => <span key={f}>{f}</span>)}
      </div>
      <div className="c9-ranks" aria-hidden="true">
        {(flipped ? [1, 2, 3, 4, 5, 6, 7, 8] : [8, 7, 6, 5, 4, 3, 2, 1]).map((r) => <span key={r}>{r}</span>)}
      </div>
    </div>
  );
}
