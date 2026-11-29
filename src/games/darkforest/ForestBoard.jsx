import { useEffect, useRef } from "react";

/*
 * ForestBoard: Dark Forest ka board.
 * Layers (neeche se upar): squares + andhera -> ped -> pieces -> kohra -> jugnu.
 * Props:
 *   board         { e4: {type, color} }  (sirf wahi pieces jo player ko dikhne chahiye)
 *   trees         ["d4", ...]
 *   sapling       "e5" ya null
 *   visible       Set of squares jo roshan hain (null = andhera band)
 *   flareSquares  squares jahan opponent ka flare chamak raha hai
 *   lastMove, selected, targets, checkSquare, flipped, onSquareClick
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

/* Har piece ko ek id do, taaki move hone pe wo slide kare (jump na kare). */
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
        if (mover && mover.color === p.color) id = mover.id;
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

function Tree() {
  return (
    <svg viewBox="0 0 100 100" className="df-tree-svg" aria-hidden="true">
      <ellipse cx="50" cy="90" rx="24" ry="5" fill="rgba(0,0,0,.45)" />
      <rect x="45" y="68" width="10" height="22" rx="2" fill="#4a3322" />
      <path d="M50 8L24 42h12L18 62h16L14 80h72L66 62h16L64 42h12z" fill="#0f3a22" stroke="#2fe08a" strokeOpacity=".55" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M50 8L36 42h10L30 62h14L26 80h24z" fill="#16552f" opacity=".7" />
    </svg>
  );
}

function Sapling() {
  return (
    <svg viewBox="0 0 100 100" className="df-sapling" aria-label="Tree is about to grow here">
      <circle cx="50" cy="50" r="38" fill="rgba(217,180,90,.12)" stroke="#d9b45a" strokeWidth="3" strokeDasharray="7 6" />
      <path d="M50 74V50M50 52C50 40 40 36 30 38c0 10 8 15 20 14M50 52c0-10 9-14 19-12 0 10-7 14-19 12" fill="none" stroke="#7cf0a6" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function ForestBoard({
  board,
  trees = [],
  sapling = null,
  visible = null,
  flareSquares = [],
  lastMove = null,
  selected = null,
  targets = [],
  checkSquare = null,
  flipped = false,
  onSquareClick,
}) {
  const rootRef = useRef(null);
  const fxRef = useRef(null);
  const pieces = usePieceIds(board, lastMove);

  /* jugnu (fireflies) */
  useEffect(() => {
    const cv = fxRef.current;
    const root = rootRef.current;
    if (!cv || !root) return undefined;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return undefined;

    const ctx = cv.getContext("2d");
    const fit = () => {
      cv.width = root.clientWidth;
      cv.height = root.clientHeight;
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(root);

    const rnd = (a, b) => a + Math.random() * (b - a);
    const flies = Array.from({ length: 24 }, () => ({
      x: rnd(0, 1), y: rnd(0, 1), vx: rnd(-0.0003, 0.0003), vy: rnd(-0.0003, 0.0003),
      ph: rnd(0, 6.28), s: rnd(1, 2.2),
    }));

    let raf = 0;
    const tick = (t) => {
      ctx.clearRect(0, 0, cv.width, cv.height);
      ctx.globalCompositeOperation = "lighter";
      flies.forEach((f) => {
        f.x = (f.x + f.vx + Math.sin(t / 1500 + f.ph) * 0.0003 + 1) % 1;
        f.y = (f.y + f.vy + Math.cos(t / 1700 + f.ph) * 0.0003 + 1) % 1;
        const a = 0.2 + 0.8 * Math.abs(Math.sin(t / 900 + f.ph));
        const x = f.x * cv.width;
        const y = f.y * cv.height;
        const r = f.s * 5;
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, `rgba(225,255,130,${a})`);
        g.addColorStop(1, "rgba(225,255,130,0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, 6.3);
        ctx.fill();
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, []);

  const occupied = new Set(Object.keys(board).filter((sq) => board[sq]));
  const targetSet = new Set(targets);
  const flareSet = new Set(flareSquares);

  const squares = [];
  for (let i = 0; i < 64; i++) {
    const row = i >> 3;
    const col = i & 7;
    const name = FILES[flipped ? 7 - col : col] + (flipped ? row + 1 : 8 - row);
    const cls = ["df-sq", (row + col) % 2 ? "d" : "l"];

    if (visible && !visible.has(name)) cls.push("shade");
    if (flareSet.has(name)) cls.push("flare");
    if (selected === name) cls.push("sel");
    if (checkSquare === name) cls.push("chk");
    if (lastMove && (lastMove.from === name || lastMove.to === name)) cls.push("last");
    if (targetSet.has(name)) cls.push(occupied.has(name) ? "cap" : "dot");

    squares.push(
      <div key={name} className={cls.join(" ")} onClick={() => onSquareClick && onSquareClick(name)} />
    );
  }

  const place = (sq) => {
    const { col, row } = disp(sq, flipped);
    return { left: `${col * 12.5}%`, top: `${row * 12.5}%` };
  };

  return (
    <div className="df-board" ref={rootRef}>
      <div className="df-inner">
        <div className="df-sqs">{squares}</div>

        <div className="df-layer">
          {trees.map((sq) => (
            <div key={sq} className="df-tree" style={place(sq)}>
              <Tree />
            </div>
          ))}
          {sapling && (
            <div className="df-tree" style={place(sapling)}>
              <Sapling />
            </div>
          )}
        </div>

        <div className="df-layer">
          {pieces.map((p) => {
            const { col, row } = disp(p.sq, flipped);
            return (
              <div
                key={p.id}
                className={`df-pc ${p.color}`}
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

      <div className="df-fog a" />
      <div className="df-fog b" />
      <canvas ref={fxRef} className="df-fx" />
    </div>
  );
}
