import { useMemo } from "react";
import "./MatrixRain.css";

/* Peeche girte 0/1 ke numbers (BitFlip jaisa). Game Room (hub) par lagaya hai.
   Usage: <MatrixRain /> kisi bhi section ke pehle child me. Section par isolation:isolate chahiye (GameModes.css me hai). */
export default function MatrixRain({ columns = 18 }) {
  const cols = useMemo(
    () =>
      Array.from({ length: columns }, (_, index) => ({
        id: index,
        left: `${(index / columns) * 100}%`,
        delay: `${Math.random() * 7}s`,
        duration: `${7 + Math.random() * 8}s`,
      })),
    [columns]
  );

  return (
    <div className="pl-rain" aria-hidden="true">
      {cols.map((c) => (
        <span key={c.id} style={{ left: c.left, animationDelay: c.delay, animationDuration: c.duration }}>
          01 10 11 00 10 01 11 00
        </span>
      ))}
    </div>
  );
}
