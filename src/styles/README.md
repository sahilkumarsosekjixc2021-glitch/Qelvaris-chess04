# styles/ — kya kahan hai

| File | Kaam |
|---|---|
| `tokens.css` | **Saare rang/spacing/font yahin.** Palette = `--q-*`, purane naam (`--bg`, `--accent`...) palette se bane hain |
| `themes.css` | Theme = ek chhota block: `:root[data-theme="forest"] {...}` |
| `theme.js` | `applyTheme("forest")`, `initTheme()`. Settings > App theme isi ko use karta hai |
| `components.css` | Shared `q-` components (card, button...) — pehle `theme.css` |
| `shell.css`, `QelvarisNav.css`, `QelvarisTheme.css` | App frame / nav |
| `index.css` | Base reset |
| `qelvaris-redesign.css`, `glass-theme.css`, `qv-compact.css` | Global override layers (ORDER mat badlo: main.jsx mein yehi order chahiye) |
| `leaklab-shared.css` | LeakLab, Analysis, Practice, BlindSpot ka shared compact CSS |

## Naya theme banana (limit bachane wala tareeka)
1. `themes.css` mein `teal` block copy karo, naam badlo, rang badlo.
2. `theme.js` ke `THEMES` mein ek line add karo.
Bas. Kisi page ki CSS/JSX ko nahi chhoona.

## Naya rang chahiye?
Page CSS mein hex mat likho. `tokens.css` mein `--q-...` add karo aur `var(--q-...)` use karo.
rgba ke liye: `rgba(var(--q-amber-rgb), .3)`.

## Rules
- Ek page = ek folder: `pages/Today/Today.jsx` + `Today.css`.
- `_unused/` mein purani/dead files hain (delete nahi ki). Build mein nahi hain. Jab pakka ho jaye to folder hata do.
- Page ke CSS ke order-sensitive layers (`Openings.compact.css`, `LeakLab.layers.css`) alag isliye hain ki beech mein doosre pages ki CSS aati hai.
