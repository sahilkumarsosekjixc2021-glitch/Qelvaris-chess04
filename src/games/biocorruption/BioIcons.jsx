// Small inline icons for the BioCorruption screen (no extra packages).
const line = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round",
  strokeLinejoin: "round",
};

const solid = { fill: "currentColor" };

const ICONS = {
  biohazard: (
    <g>
      {[0, 120, 240].map((angle) => (
        <path
          key={angle}
          {...solid}
          fillRule="evenodd"
          transform={`rotate(${angle} 12 13)`}
          d="M12 1.5a5.8 5.8 0 1 1 0 11.6a5.8 5.8 0 1 1 0-11.6zM12 1.9a4.2 4.2 0 1 0 0 8.4a4.2 4.2 0 1 0 0-8.4z"
        />
      ))}
      <circle cx="12" cy="13" r="4.4" fill="none" stroke="currentColor" strokeWidth="1.3" />
      <circle cx="12" cy="13" r="1.4" fill="#06120a" />
    </g>
  ),
  crown: (
    <path {...solid} d="M3 7l4.5 4L12 4l4.500 7L21 7l-2 11H5L3 7zm2 13h14v2H5z" />
  ),
  pawn: (
    <path {...solid} d="M12 2.500a3.800 3.800 0 0 1 2.300 6.800H16v2h-2c.2 3 1.200 5.200 3 6.700v1H7v-1c1.800-1.5 2.800-3.700 3-6.700H8v-2h1.700A3.8 3.8 0 0 1 12 2.500zM5.500 20h13v2h-13z" />
  ),
  rook: (
    <path {...solid} d="M6 3h3v2h1.5V3h3v2H15V3h3v5l-2 2 .8 8H18v2H6v-2h1.200L8 10 6 8V3zM5 20.500h14V22H5z" />
  ),
  clock: (
    <g {...line}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </g>
  ),
  timer: (
    <g {...line}>
      <circle cx="12" cy="14" r="8" />
      <path d="M12 10v4M9 2h6M12 2v4M18.500 6.500l1.500-1.500" />
    </g>
  ),
  target: (
    <g {...line}>
      <circle cx="12" cy="12" r="8" />
      <circle cx="12" cy="12" r="3" />
      <path d="M12 1.500V5M12 19v3.500M1.500 12H5M19 12h3.500" />
    </g>
  ),
  forward: <path {...line} strokeWidth="2.600" d="M5 5l7 7-7 7M13 5l7 7-7 7" />,
  cycle: (
    <path {...line} d="M20 11a8 8 0 0 0-14-4.500L4 9M4 4v5h5M4 13a8 8 0 0 0 14 4.500l2-2.500M20 20v-5h-5" />
  ),
  bars: <path {...solid} d="M3 13h4v8H3zM10 3h4v18h-4zM17 9h4v12h-4z" />,
  gamepad: (
    <path {...solid} fillRule="evenodd" d="M7 6h10c3.500 0 5 4 5 8.500 0 2.500-1 4-2.700 4-1.800 0-2.800-2-4.300-3H9c-1.500 1-2.500 3-4.300 3C3 18.500 2 17 2 14.500 2 10 3.500 6 7 6zm0 3v2H5v2h2v2h2v-2h2v-2H9V9H7zm9 .2a1.300 1.300 0 1 0 0 2.600 1.300 1.300 0 0 0 0-2.600zm2 3a1.300 1.300 0 1 0 0 2.600 1.300 1.300 0 0 0 0-2.600z" />
  ),
  gear: (
    <g {...line}>
      <circle cx="12" cy="12" r="3" />
      <circle cx="12" cy="12" r="7" />
      <path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.900 4.900L7 7M17 17l2.100 2.100M19.100 4.900L17 7M7 17l-2.100 2.100" />
    </g>
  ),
  exit: <path {...line} d="M10 4H5v16h5M9 12h11M16 8l4 4-4 4" />,
  flag: (
    <g>
      <path {...line} d="M5 21V4" />
      <path {...solid} d="M6 4c4-2 7 2 13 0v10c-6 2-9-2-13 0z" />
    </g>
  ),
  handshake: (
    <path {...line} d="M2 8l4-2 5 1-3.500 4c1 1.500 2.500 1 4.500-.5l6 5.500-2 2-2-1.500-2 2-2-1.500-2 1L2 14M11 7l3-1 4 0 4 2v6l-4 2" />
  ),
  undo: <path {...line} strokeWidth="2.600" d="M9 4L4 9l5 5M4 9h10a6 6 0 0 1 0 12h-3" />,
  chat: (
    <path {...solid} fillRule="evenodd" d="M4 4h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-8l-5 4v-4H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zm3 5.500a1.500 1.500 0 1 0 0 3 1.500 1.500 0 0 0 0-3zm5 0a1.500 1.500 0 1 0 0 3 1.500 1.500 0 0 0 0-3zm5 0a1.500 1.500 0 1 0 0 3 1.500 1.500 0 0 0 0-3z" />
  ),
};

export default function BioIcon({ name }) {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false">
      {ICONS[name]}
    </svg>
  );
}
