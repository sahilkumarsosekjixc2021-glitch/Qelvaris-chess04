import { useCallback, useEffect, useRef, useState } from "react";
import { SpeedInsights } from "@vercel/speed-insights/react";
import { Analytics } from "@vercel/analytics/react";


import BiocorruptionPage from "./BiocorruptionPage.jsx";
import Openings from "./Openings.jsx";
import Today from "./Today";
import LeakLab from "./LeakLab";
import { dbAll } from "./storage";
import Connect from "./Connect";
import Review from "./Review";
import DNA from "./DNA";
import Games from "./Games";
import Play from "./Play";
import Settings from "./Settings";
import Profile from "./Profile";
import { useAuth } from "./context/AuthContext";

import "./theme.css";
import "./shell.css";

import { applySavedSettings } from "./settingsData";
import { playSound, unlockAudio } from "./sound";

const NAV = [
  "Today",
  "DNA",
  "Review",
  "Leak Lab",
  "Play",
  "Openings",
  "Games",
];

const ALL_PAGES = [...NAV, "Profile", "Settings", "Connect"];

/* Is page par network-lines wala background NAHI lagega (game modes wale pages).
   Sab doosre pages par lagega. */
const NO_BACKGROUND_PAGE = "Play";

/* Dropdown menu: cursor hatne ke baad kitni der (ms) mein band ho.
   Default 5000 = 5 second. 0 = turant. Kisi bhi click par menu turant band ho jata hai. */
const MENU_CLOSE_DELAY_MS = 5000;

/* Har dropdown ki rows yahin se badalti hain.
   section = page ke andar kaun sa hissa khulega. icon = chhota nishaan. */
const NAV_MENUS = {
  "Leak Lab": [
    {
      label: "Your leaks",
      section: "leaks",
      description: "Train your personal weaknesses",
      icon: "◎",
    },
    {
      label: "Practice puzzles",
      section: "puzzles",
      description: "Solve fresh chess puzzles",
      icon: "✣",
    },
  ],
  Openings: [
    {
      label: "Opening tree",
      section: "tree",
      description: "Your lines as White and Black",
      icon: "♟",
    },
    {
      label: "Explore",
      section: "explore",
      description: "Browse every opening",
      icon: "⌕",
    },
    {
      label: "Study",
      section: "study",
      description: "Learn the main ideas",
      icon: "♞",
    },
    {
      label: "Practice",
      section: "practice",
      description: "Test yourself on a line",
      icon: "↻",
    },
    {
      label: "My repertoire",
      section: "repertoire",
      description: "Openings you saved",
      icon: "★",
    },
  ],
  Games: [
    {
      label: "All games",
      section: "all",
      description: "Your full archive",
      icon: "♟",
    },
    {
      label: "Wins",
      section: "win",
      description: "Games you won",
      icon: "♛",
    },
    {
      label: "Losses",
      section: "loss",
      description: "Games to learn from",
      icon: "♜",
    },
    {
      label: "Draws",
      section: "draw",
      description: "Shared results",
      icon: "♝",
    },
    {
      label: "Saved",
      section: "saved",
      description: "Games you starred",
      icon: "☆",
    },
  ],
};

const PAGE_NOTES = {
  Connect: "Connect your chess games to start discovering your weaknesses.",
  Today: "Your daily personalized chess improvement plan.",
  DNA: "Understand your chess skills and weaknesses.",
  Review: "Explore the important turning points in your games.",
  "Leak Lab": "Practice positions from your own games.",
  Play: "Enter the Qelvaris game room.",
  Openings: "Explore your personal opening tree.",
  Games: "All your chess games in one library.",
  Profile: "Your personal chess identity and player overview.",
  Settings: "Board theme, language and data settings.",
};

function ComingSoon({ title }) {
  return (
    <div className="qv-soon">
      <span className="q-badge q-badge--accent">
        Coming next
      </span>

      <h2 className="q-title" style={{ marginTop: 14 }}>
        {title}
      </h2>

      <p className="q-muted">
        {PAGE_NOTES[title] || "This page is coming soon."}
      </p>
    </div>
  );
}

function App() {
  const { user } = useAuth();

  const [active, setActive] = useState("Today");
  const [openMenu, setOpenMenu] = useState(null);
  const [pendingSection, setPendingSection] = useState(null);

  const closeTimer = useRef(null);
  const openedAt = useRef(0);

  const cancelClose = useCallback(() => {
    if (closeTimer.current) {
      clearTimeout(closeTimer.current);
      closeTimer.current = null;
    }
  }, []);

  const closeMenuNow = useCallback(() => {
    cancelClose();
    setOpenMenu(null);
  }, [cancelClose]);

  const scheduleClose = useCallback(() => {
    cancelClose();
    closeTimer.current = setTimeout(() => {
      closeTimer.current = null;
      setOpenMenu(null);
    }, MENU_CLOSE_DELAY_MS);
  }, [cancelClose]);

  const openMenuNow = useCallback(
    (name) => {
      cancelClose();
      openedAt.current = Date.now();
      setOpenMenu(name);
    },
    [cancelClose]
  );

  /* Menu khula ho to: kahin bhi click ya Esc dabane par turant band */
  useEffect(() => {
    if (!openMenu) return undefined;

    function onDocumentClick() {
      /* Jis click se menu khula, wahi click band na kar de (phone par tap) */
      if (Date.now() - openedAt.current < 350) return;
      closeMenuNow();
    }

    function onKeyDown(event) {
      if (event.key === "Escape") closeMenuNow();
    }

    document.addEventListener("click", onDocumentClick);
    document.addEventListener("keydown", onKeyDown);

    return () => {
      document.removeEventListener("click", onDocumentClick);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [openMenu, closeMenuNow]);

  useEffect(() => cancelClose, [cancelClose]);

  useEffect(() => {
    applySavedSettings();
  }, []);

  useEffect(() => {
    let alive = true;

    dbAll("games")
      .then((games) => {
        if (alive && games.length === 0) {
          setActive("Connect");
        }
      })
      .catch((error) => {
        console.error("Could not read games:", error);
      });

    return () => {
      alive = false;
    };
  }, []);

  // Handle navigation events from other pages.
  useEffect(() => {
    const onNavigate = (event) => {
      const detail = event.detail;

      const page =
        typeof detail === "string"
          ? detail
          : detail?.page;

      if (ALL_PAGES.includes(page)) {
        setActive(page);
        closeMenuNow();
      }
    };

    window.addEventListener("qelvaris-navigate", onNavigate);

    return () => {
      window.removeEventListener("qelvaris-navigate", onNavigate);
    };
  }, [closeMenuNow]);

  /* Page khulne ke BAAD section ka event bhejo, taaki naya page use sun sake */
  useEffect(() => {
    if (!pendingSection || pendingSection.page !== active) return;

    window.dispatchEvent(
      new CustomEvent("qelvaris-subnavigate", { detail: pendingSection })
    );
    setPendingSection(null);
  }, [pendingSection, active]);

  function navigate(page) {
    setActive(page);
    closeMenuNow();
  }

  // Page ke andar kisi hisse par jao (Leak Lab, Openings, Games).
  function navigateToSection(page, section) {
    setActive(page);
    closeMenuNow();
    setPendingSection({ page, section });
  }

  function handleShellClick(event) {
    const button = event.target.closest("button");

    if (!button || button.disabled) return;
    if (button.closest(".qb-board")) return;

    unlockAudio();
    playSound("click");
  }

  function renderPage() {
    if (active === "Profile") return <Profile />;
    if (active === "Settings") return <Settings />;
    if (active === "Games") return <Games />;
    if (active === "Today") return <Today />;
    if (active === "Openings") return <Openings />;
    if (active === "Connect") return <Connect />;
    if (active === "Review") return <Review />;
    if (active === "Leak Lab") return <LeakLab />;
    if (active === "Play") return <Play />;
    if (active === "DNA") return <DNA />;

    return <ComingSoon title={active} />;
  }

  return (
    <div className="qv-shell" onClick={handleShellClick}>
      <header className="qv-topbar">
        <button
          className="qv-brand"
          onClick={() => navigate("Today")}
          aria-label="Go to Qelvaris home"
        >
          <span className="qv-brand-logo">Q</span>
          <span className="qv-brand-name">Qelvaris</span>
        </button>

        <nav className="qv-nav" aria-label="Main navigation">
          {NAV.map((name) => {
            const menuItems = NAV_MENUS[name];

            if (!menuItems) {
              return (
                <button
                  key={name}
                  className={`qv-tab ${
                    active === name ? "is-active" : ""
                  }`}
                  onClick={() => navigate(name)}
                  aria-current={
                    active === name ? "page" : undefined
                  }
                >
                  {name}
                </button>
              );
            }

            const isOpen = openMenu === name;

            return (
              <div
                key={name}
                className={`qv-nav-item ${isOpen ? "is-open" : ""}`}
                onPointerEnter={(event) => {
                  if (event.pointerType !== "touch") openMenuNow(name);
                }}
                onPointerLeave={(event) => {
                  if (event.pointerType !== "touch") scheduleClose();
                }}
                onFocus={(event) => {
                  if (event.target.matches(":focus-visible")) openMenuNow(name);
                }}
                onBlur={(event) => {
                  if (!event.currentTarget.contains(event.relatedTarget)) {
                    scheduleClose();
                  }
                }}
              >
                <button
                  className={`qv-tab qv-tab--dropdown ${
                    active === name ? "is-active" : ""
                  }`}
                  onClick={() => {
                    /* Phone par pehla tap menu kholta hai, doosra page */
                    const canHover = window.matchMedia("(hover: hover)").matches;
                    if (!canHover && !isOpen) {
                      openMenuNow(name);
                      return;
                    }
                    navigateToSection(name, menuItems[0].section);
                  }}
                  aria-haspopup="true"
                  aria-expanded={isOpen}
                >
                  {name}
                </button>

                <div
                  className={`qv-dropdown qv-dropdown--${name
                    .toLowerCase()
                    .replace(/\s+/g, "-")}`}
                >
                  <div className="qv-dropdown-list">
                    {menuItems.map((item) => (
                      <button
                        key={item.section}
                        className="qv-dropdown-option"
                        onClick={() => navigateToSection(name, item.section)}
                      >
                        <span className="qv-dropdown-icon" aria-hidden="true">
                          {item.icon}
                        </span>

                        <span className="qv-dropdown-option-copy">
                          <span className="qv-dropdown-option-title">
                            {item.label}
                          </span>

                          <span className="qv-dropdown-option-description">
                            {item.description}
                          </span>
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            );
          })}
        </nav>

        <div className="qv-right">
          <button
            className={`qv-settings ${
              active === "Connect" ? "is-active" : ""
            }`}
            onClick={() => navigate("Connect")}
          >
            + Add games
          </button>

          <button
            className={`qv-settings ${
              active === "Settings" ? "is-active" : ""
            }`}
            onClick={() => navigate("Settings")}
          >
            Settings
          </button>

          <button
            className={`qv-avatar ${
              active === "Profile" ? "is-active" : ""
            }`}
            title="Open Profile"
            aria-label="Open Profile"
            aria-current={
              active === "Profile" ? "page" : undefined
            }
            onClick={() => navigate("Profile")}
          >
            {user?.user_metadata?.display_name
              ?.charAt(0)
              ?.toUpperCase() ||
              user?.email?.charAt(0).toUpperCase() ||
              "Y"}
          </button>
        </div>
      </header>

      <main className={`qv-main ${active === NO_BACKGROUND_PAGE ? "" : "qv-main--net"}`}>
        {renderPage()}
      </main>

      <SpeedInsights />
      <Analytics />
    </div>
  );
}

export default App;