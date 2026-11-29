/*
  Kai games ek saath analyse karta hai.
  Stockfish ka "lite single" build ek hi CPU core use karta hai, isliye ek worker se 30 games line se
  chalane mein bahut time lagta hai. Yahan har "lane" apna alag Stockfish worker chalata hai aur
  queue se agli game uthata hai, to 2-3 cores ek saath kaam karte hain.

  await runPool({
    items,                       // analyse karne wali games
    size: 3,                     // kitne worker ek saath
    engines: [],                 // caller ka array: yahan har banaya engine daala jaata hai (taaki Stop dabne par rok sako)
    makeEngine: () => createEngine(...),
    work: async (item, engine) => { ... },
    isCancelled: () => false,
  });

  Ek bhi lane fail ho to baaki sab ruk jaate hain aur pehli asli error wapas aati hai.
*/
export async function runPool({ items, size = 1, engines = [], makeEngine, work, isCancelled = () => false }) {
  if (!items.length) return;

  let next = 0;
  let failure = null;

  const stopAll = () => {
    for (const engine of engines) {
      try {
        engine.stop();
      } catch {
        /* ignore */
      }
    }
  };

  async function lane() {
    const engine = makeEngine();
    engines.push(engine);

    while (!failure && !isCancelled()) {
      const item = items[next];
      if (!item) break;
      next += 1;
      await work(item, engine);
    }
  }

  const lanes = Math.max(1, Math.min(size, items.length));

  try {
    await Promise.all(
      Array.from({ length: lanes }, () =>
        lane().catch((error) => {
          if (!failure) {
            failure = error;
            stopAll();
          }
          throw error;
        })
      )
    );
  } finally {
    stopAll();
  }
}

/* Is device par kitne worker theek rahenge (har ek ~50 MB leta hai). Phone / kam RAM par kam. */
export function poolSize() {
  const cores = (typeof navigator !== "undefined" && navigator.hardwareConcurrency) || 2;
  const memory = typeof navigator !== "undefined" ? navigator.deviceMemory : undefined;
  if (memory && memory <= 2) return 1;
  return Math.min(3, Math.max(1, Math.floor(cores / 2)));
}
