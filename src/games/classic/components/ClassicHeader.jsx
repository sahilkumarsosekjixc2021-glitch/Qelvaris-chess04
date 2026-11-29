import { useEffect, useState } from "react";
import CIcon from "./ClassicIcons";
import { ThemePicker } from "../boardThemes";

/* Upar ki patti (Fog of War jaisi): PLAY / CLASSIC MISSIONS, mode pill, board theme (gear), Exit */
export default function ClassicHeader({ pill, onCrumb, onExit, bt }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <header className="cl-top">
      <nav className="cl-crumbs" aria-label="Breadcrumb">
        <CIcon n="pad" />
        <button type="button" onClick={onCrumb}>PLAY</button>
        <i>/</i>
        <b>CLASSIC MISSIONS</b>
      </nav>

      <div className="cl-pill"><span className="cl-pill-dot" />{pill}</div>

      <div className="cl-gear-wrap">
        <button type="button" className="cl-icon-btn" aria-label="Board theme" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
          <CIcon n="gear" />
        </button>
        {open && (
          <div className="cl-pop" role="menu">
            <p>Board theme</p>
            <ThemePicker value={bt.theme.id} onChange={bt.choose} />
          </div>
        )}
      </div>

      <button type="button" className="cl-exit" onClick={onExit}>
        <CIcon n="exit" />
        Exit
      </button>
    </header>
  );
}
