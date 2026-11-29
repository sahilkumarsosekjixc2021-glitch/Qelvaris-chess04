// Small inline icons for the Fog of War screen (no extra packages).
const line = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round",
  strokeLinejoin: "round",
};

const solid = { fill: "currentColor" };

const ICONS = {
  eye: (
    <g>
      <path {...line} d="M2 12s3.600-7 10-7 10 7 10 7-3.600 7-10 7S2 12 2 12z" />
      <circle cx="12" cy="12" r="3.600" {...solid} />
      <circle cx="13.300" cy="10.800" r="1.100" fill="#0a1420" />
    </g>
  ),
  mask: (
    <path {...solid} fillRule="evenodd" d="M3 5c5-2.500 13-2.500 18 0v6c0 5.500-4.500 9-9 11-4.500-2-9-5.500-9-11zM6.500 10c1-1.800 3.500-1.800 4.500 0-1 1.300-3.500 1.300-4.500 0zm6.5 0c1-1.800 3.500-1.800 4.500 0-1 1.300-3.500 1.300-4.500 0zm-5 5c2.500 3 5.500 3 8 0-2.500 1-5.500 1-8 0z" />
  ),
  info: (
    <g {...line}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v6M12 7.200v.1" />
    </g>
  ),
  move: <path {...line} strokeWidth="2.600" d="M4 12h15M13 6l6 6-6 6" />,
  crown: (
    <path {...solid} d="M3 7l4.5 4L12 4l4.500 7L21 7l-2 11H5L3 7zm2 13h14v2H5z" />
  ),
  timer: (
    <g {...line}>
      <circle cx="12" cy="14" r="8" />
      <path d="M12 10v4M9 2h6M12 2v4M18.500 6.500l1.500-1.500" />
    </g>
  ),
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

export default function FogIcon({ name }) {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false">
      {ICONS[name]}
    </svg>
  );
}
