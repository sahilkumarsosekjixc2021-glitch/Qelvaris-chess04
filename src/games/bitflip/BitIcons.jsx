// Small inline icons for the BitFlip screen (no extra packages).
const line = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round",
  strokeLinejoin: "round",
};

const solid = { fill: "currentColor" };

const ICONS = {
  chip: (
    <g {...line}>
      <rect x="6" y="6" width="12" height="12" rx="2" />
      <rect x="10" y="10" width="4" height="4" />
      <path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4" />
    </g>
  ),
  king: (
    <path {...solid} d="M11 1h2v2h2v2h-2v2.2c2.500-.8 6 .4 6 3.600 0 2.200-1.500 3.600-2.500 5.200L17 19H7l.5-3C6.500 14.4 5 13 5 10.800c0-3.200 3.500-4.4 6-3.600V5H9V3h2zM5.500 20.500h13V23h-13z" />
  ),
  command: (
    <path {...line} d="M9 9h6v6H9zM9 9H6.500A2.500 2.500 0 1 1 9 6.500zM15 9V6.500A2.500 2.500 0 1 1 17.500 9zM15 15h2.500a2.500 2.500 0 1 1-2.500 2.500zM9 15v2.500A2.500 2.500 0 1 1 6.500 15z" />
  ),
  hourglass: <path {...line} d="M6 3h12M6 21h12M7 3c0 5 5 6 5 9s-5 4-5 9M17 3c0 5-5 6-5 9s5 4 5 9" />,
  flip: <path {...line} d="M4 9V7h15l-3-3M20 15v2H5l3 3" />,
  file: (
    <path {...solid} fillRule="evenodd" d="M5 2h10l5 5v15H5zM8 10v2h9v-2zm0 4v2h9v-2zm0 4v2h6v-2z" />
  ),
  trophy: (
    <path {...solid} d="M7 3h10v2h4v3c0 3-2 4.500-4.200 4.800A5 5 0 0 1 13 15.900V18h3v3H8v-3h3v-2.100a5 5 0 0 1-3.800-3.100C5 12.500 3 11 3 8V5h4zM5 7v1c0 1.300.8 2.200 2 2.600V7zm14 0h-2v3.600c1.200-.4 2-1.300 2-2.600z" />
  ),
  pulse: <path {...line} d="M2 12h4l3-8 6 16 3-8h4" />,
  crown: (
    <path {...solid} d="M3 7l4.5 4L12 4l4.500 7L21 7l-2 11H5L3 7zm2 13h14v2H5z" />
  ),
  clock: (
    <g {...line}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </g>
  ),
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

export default function BitIcon({ name }) {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false">
      {ICONS[name]}
    </svg>
  );
}
