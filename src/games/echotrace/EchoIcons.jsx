const PATHS = {
  gamepad: "M7 7h10c3 0 5 4 5 8 0 2-1 3-2 3-2 0-2-3-5-3H9c-3 0-3 3-5 3-1 0-2-1-2-3 0-4 2-8 5-8zM8 9v4M6 11h4M16 10h.01M18 12h.01",
  echo: "M12 11a1 1 0 1 0 .01 0M8.5 8.5a5 5 0 0 0 0 7M15.500 8.500a5 5 0 0 1 0 7M5.500 5.500a9 9 0 0 0 0 13M18.500 5.500a9 9 0 0 1 0 13",
  flip: "M7 4v16M7 4L3.500 7.500M7 4l3.500 3.500M17 20V4M17 20l-3.500-3.500M17 20l3.500-3.500",
  gear: "M12 9a3 3 0 1 0 .01 0M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2",
  exit: "M10 4H5v16h5M9 12h11M16 8l4 4-4 4",
  clock: "M12 3a9 9 0 1 0 .01 0M12 7v5l3 2",
  draw: "M5 9h14M5 15h14",
  flag: "M6 21V4M6 5h12l-2.500 4L18 13H6",
  sound: "M4 9v6h4l5 4V5L8 9zM16 9a4 4 0 0 1 0 6M18.500 6.500a8 8 0 0 1 0 11",
  mute: "M4 9v6h4l5 4V5L8 9zM16 9l5 6M21 9l-5 6",
};

export default function EchoIcon({ name }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d={PATHS[name]} />
    </svg>
  );
}
