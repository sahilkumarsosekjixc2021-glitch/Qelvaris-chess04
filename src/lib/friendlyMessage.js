
export const OFFLINE_TEXT = "Network error. Please check your internet connection.";

const TECHNICAL = /\bjwt\b|pgrst|postgres|\bsql|violates|row-level security|permission denied|does not exist|schema cache|typeerror|referenceerror|syntaxerror|undefined|\bnull\b|\bstack\b|supabase|\bat \S+\.(js|jsx):\d+|^\s*[{[]/i;

export function friendlyMessage(error, fallback = "Something went wrong. Please try again.") {
  if (!error) return fallback;

  const message =
    typeof error === "string"
      ? error
      : error.message || error.details || error.hint || "";

  if (!message) return fallback;

  const normalized = message.toLowerCase();

  if (normalized.includes("invalid login credentials")) {
    return "Incorrect email or password.";
  }

  if (normalized.includes("email not confirmed")) {
    return "Please verify your email before logging in.";
  }

  if (normalized.includes("user already registered")) {
    return "An account with this email already exists.";
  }

  if (/failed to fetch|networkerror|network request failed|load failed|\bnetwork\b/.test(normalized)) {
    return OFFLINE_TEXT;
  }

  if (normalized.includes("timeout")) {
    return "Request timed out. Please try again.";
  }

  // Technical messages (database, token, code errors) are never shown to players.
  if (TECHNICAL.test(message) || message.length > 160) return fallback;

  return message;
}
