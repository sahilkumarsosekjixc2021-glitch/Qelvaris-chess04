/* QV-ROLLING: kaun se games "active" hain (pure hisaab, koi browser ya database nahi).

   Rolling window: site hamesha sabse NAYE N analysed imported games aur sabse naye M bot games dikhati hai.
   Purane games delete nahi hote, bas inactive ho jaate hain (limit badhne ya Pro lene par wapas aa jaate hain).

   entries = [{ record, source }]   record.time = game ki date (ms), source = "lichess" | "chesscom" | "pgn" | "bot" ...
   limits  = { imported: 30, bot: 50 }   (Infinity = koi limit nahi)                                              */

export const isBotGame = (source) => source === "bot";

function newest(list, limit) {
  if (!Number.isFinite(limit)) return list;
  return list
    .slice()
    .sort((a, b) => (b.record.time || 0) - (a.record.time || 0))
    .slice(0, Math.max(0, limit));
}

// Wahi entries lautaata hai jo active hain, purane order mein.
export function selectActive(entries, limits) {
  const imported = [];
  const bots = [];

  for (const entry of entries) {
    (isBotGame(entry.source) ? bots : imported).push(entry);
  }

  const keep = new Set([...newest(imported, limits.imported), ...newest(bots, limits.bot)]);
  return entries.filter((entry) => keep.has(entry));
}
