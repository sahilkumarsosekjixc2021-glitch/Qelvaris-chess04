import "./Chess960Fx.css";

/*
 * Chess960Fx: Chess960 ki apni cheeje, shared Board ke UPAR ek alag SVG layer mein.
 * Board.jsx ko chhuna nahi padta. Dono ka viewBox same (0 0 800 800), isliye squares match karte hain.
 *
 * Kya dikhata hai:
 *   1) intro   : game shuru hone pe dono back rank ek ek karke sone jaise chamakti hain (shuffle reveal)
 *   2) castle  : king chuno to rook pe sone ka ring + king aur rook kahan jayenge uska halka bhoot
 *   3) flash   : castling ke baad king aur rook ke naye squares pe lehar
 *   4) check   : check mein king ke square pe laal pulse
 */

const FILES = "abcdefgh";
const KING_DEST = { K: "g", Q: "c" };
const ROOK_DEST = { K: "f", Q: "d" };
const VS = "\uFE0E";

function topLeft(sq, flipped) {
  const file = FILES.indexOf(sq[0]);
  const rank = Number(sq[1]);
  return {
    x: (flipped ? 7 - file : file) * 100,
    y: (flipped ? rank - 1 : 8 - rank) * 100,
  };
}

export default function Chess960Fx({
  flipped = false,
  color = "w", // ghost ka rang (khilaadi ka)
  castles = [], // [{ side: "K" | "Q", king: "b1", rook: "c1" }]
  lastCastle = null, // { kingTo, rookTo }
  plies = 0,
  checkSquare = null,
}) {
  return (
    <svg className="c9fx" viewBox="0 0 800 800" aria-hidden="true">
      {/* 1) intro */}
      <g className="c9fx-intro">
        {[1, 8].flatMap((rank) =>
          [...FILES].map((f, i) => {
            const p = topLeft(f + rank, flipped);
            return (
              <rect key={f + rank} x={p.x} y={p.y} width="100" height="100" style={{ animationDelay: `${i * 90}ms` }} />
            );
          })
        )}
      </g>

      {/* 4) check */}
      {checkSquare &&
        (() => {
          const p = topLeft(checkSquare, flipped);
          return (
            <g className="c9fx-check">
              <rect x={p.x + 3} y={p.y + 3} width="94" height="94" rx="10" />
            </g>
          );
        })()}

      {/* 2) castling preview */}
      {castles.map((c) => {
        const rank = c.king[1];
        const rook = topLeft(c.rook, flipped);
        const kingTo = topLeft(KING_DEST[c.side] + rank, flipped);
        const rookTo = topLeft(ROOK_DEST[c.side] + rank, flipped);
        return (
          <g key={c.side} className="c9fx-castle">
            <circle className="c9fx-ring" cx={rook.x + 50} cy={rook.y + 50} r="46" />
            <text className={`qb-piece qb-piece--${color} c9fx-ghost`} x={kingTo.x + 50} y={kingTo.y + 54} fontSize="84" textAnchor="middle" dominantBaseline="central">
              {"♚"}{VS}
            </text>
            <text className={`qb-piece qb-piece--${color} c9fx-ghost`} x={rookTo.x + 50} y={rookTo.y + 54} fontSize="84" textAnchor="middle" dominantBaseline="central">
              {"♜"}{VS}
            </text>
          </g>
        );
      })}

      {/* 3) castling ke baad lehar */}
      {lastCastle && (
        <g key={`flash-${plies}`} className="c9fx-flash">
          {[lastCastle.kingTo, lastCastle.rookTo].map((sq) => {
            const p = topLeft(sq, flipped);
            return (
              <g key={sq}>
                <circle className="c9fx-wave" cx={p.x + 50} cy={p.y + 50} r="40" />
                <circle className="c9fx-wave late" cx={p.x + 50} cy={p.y + 50} r="40" />
              </g>
            );
          })}
        </g>
      )}
    </svg>
  );
}
