# Clash of Warcraft Online

The online page for **Clash of Warcraft**, a free, fan-made Warcraft III map. It shares your saved base and brings other players' bases into your game for PvP raids.

**Open it here:** https://karinkashi02.github.io/clash-of-warcraft-online/

## What it does

You pick your `Documents\Warcraft III` folder. The page uses only `CustomMapData\ClashOfWarcraft` inside it. While the tab is open, it

- reads `my_base.txt` and sends it to the online database when it changes
- writes other players' bases to `rivals\rival1.txt` up to `rival20.txt`

The browser gives it no access outside the folder you pick, and it can't run programs. If you want to give it less, pick `CustomMapData\ClashOfWarcraft` directly. It never asks for a login, an email or a payment.

## Files

| File | What it is |
| --- | --- |
| `index.html` | The page. The Content-Security-Policy line only allows connections to the map's own database |
| `app.js` | Everything it does, with comments |
| `ticker.js` | A timer, so the page keeps working while the game is in front |
| `style.css`, `icon.svg`, `fonts/` | How it looks. The fonts are free under the licences in that folder |

The key in `app.js` is Supabase's publishable key, which is meant to be public. Players can't read or change the table directly.

Works in Chrome, Edge and Opera on a computer. Not made or endorsed by Blizzard Entertainment or Supercell.
