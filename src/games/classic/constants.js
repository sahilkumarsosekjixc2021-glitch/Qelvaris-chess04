/* QV-STREAK: isse chhoti bot game (total chaalein, dono taraf ki) save/review nahi hogi.
   Pehle 1 chaal ki game bhi "Win" ban kar library mein chali jati thi. */
export const MIN_SAVE_PLIES = 10;

/* Har naye game ki shuruaati ginti */
export const FRESH = {
  freeLost: 0,
  pausesUsed: 0,
  clockAt25: null,
  userMoves: 0,
};

/* QV-RESUME: chalta hua Classic game refresh ya wapas aane par bacha rehta hai.
   Door rehne ka time tumhari baari mein tumhare clock se katta hai (bot ke clock se nahi).
   1 ghante se zyada door raho to purana game chhod dete hain (record nahi hota). */
export const SESSION_KEY = "play.classic.session";
export const SESSION_MAX_AWAY_S = 60 * 60;
