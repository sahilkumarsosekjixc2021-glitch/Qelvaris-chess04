// Small inline icons for the Dark Forest screens (no extra packages).
const line = { fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round" };
const solid = { fill: "currentColor" };

const ICONS = {
  gamepad: <path {...solid} fillRule="evenodd" d="M7 6h10c3.500 0 5 4 5 8.500 0 2.500-1 4-2.700 4-1.800 0-2.800-2-4.300-3H9c-1.500 1-2.500 3-4.300 3C3 18.500 2 17 2 14.500 2 10 3.500 6 7 6zm0 3v2H5v2h2v2h2v-2h2v-2H9V9H7zm9 .2a1.300 1.300 0 1 0 0 2.600 1.300 1.300 0 0 0 0-2.600zm2 3a1.300 1.300 0 1 0 0 2.600 1.300 1.300 0 0 0 0-2.600z" />,
  exit: <path {...line} d="M10 4H5v16h5M9 12h11M16 8l4 4-4 4" />,
  tree: <g {...line}><path d="M12 3l-6 8h3l-4 6h14l-4-6h3z" /><path d="M12 17v4" /></g>,
  moon: <path {...line} d="M20 14.500A8 8 0 0 1 9.500 4 8 8 0 1 0 20 14.500z" />,
  sun: <g {...line}><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.500 1.500M17.500 17.500L19 19M19 5l-1.500 1.500M6.500 17.500L5 19" /></g>,
  flag: <g><path {...line} d="M5 21V4" /><path {...solid} d="M6 4c4-2 7 2 13 0v10c-6 2-9-2-13 0z" /></g>,
  undo: <path {...line} strokeWidth="2.600" d="M9 4L4 9l5 5M4 9h10a6 6 0 0 1 0 12h-3" />,
  plus: <path {...line} strokeWidth="2.600" d="M12 5v14M5 12h14" />,
  eye: <g><path {...line} d="M2 12s3.600-7 10-7 10 7 10 7-3.600 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3.200" {...solid} /></g>,
};

export default function ForestIcon({ name }) {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false">
      {ICONS[name]}
    </svg>
  );
}
