# Fronton Racket Challenge

A browser fronton game that introduces people to the sport and to the handmade paddles of Fronton Racket (Montevideo, Uruguay).

It uses only HTML, CSS and JavaScript. There is nothing to install or build, and no server or external library is needed.

| File | What it contains |
|---|---|
| `index.html` | Screens and buttons |
| `translations.js` | Every text of the game, in Spanish and English |
| `style.css` | Look of the menus and the on-screen information |
| `game.js` | The game. All settings are at the top, in `CONFIG` |
| `manifest.webmanifest` | Name, colours and icons of the installed application |
| `sw.js` | Service worker: the offline copy and its version |
| `pwa.js` | Install button, update notice and offline notices |
| `tools/update-version.js` | Marks a new version before publishing |
| `vercel.json` | Tells Vercel not to keep old copies of `sw.js` and the manifest |
| `assets/optimized/` | Pictures used by the game: paddles, logo, wolf and icons |
| `images/` | Your original photos and logo. The game does not load them, so they are not needed online |
| `README.md` | This guide |

## Run the game with Live Server

1. Open this folder in VS Code.
2. Install the **Live Server** extension (by Ritwick Dey) if you do not have it.
3. Right-click `index.html` and choose **Open with Live Server**.
4. The game opens in your browser and reloads when you save a file.

**To try it on your phone:** connect the phone to the same Wi-Fi and open `http://YOUR-COMPUTER-IP:5500`. On that address the phone's share menu is not available because it needs `https`, so the game copies the text instead. The share menu works once the site is on Vercel.

## Controls

| Action | Computer | Phone |
|---|---|---|
| Move the paddle | Mouse or arrow keys | Drag a finger anywhere on the court |
| Swing | Left click or Space | **Golpear** button, a quick tap, or a second finger |
| Pause | P or Esc | Pause button |
| Sound | M | Sound button |
| Language | Selector in the main menu, in the settings and in the pause menu | The same |
| Start or restart | Enter | Tap the button |

## Change the game settings

Open `game.js`. The `CONFIG` object at the top holds every value. Save the file and reload the page to see the change.

| I want to change... | Edit |
|---|---|
| Ball speed (all modes) | `physics.ballSpeed` |
| Speed of one mode | `modes.<mode>.tempo` (1 = normal) |
| How fast it gets harder | `modes.<mode>.tempoStep` and `spreadStep` |
| Maximum speed | `modes.<mode>.tempoMax` |
| Returns needed to level up | `difficulty.returnsPerLevel` |
| Gravity and bounces | `physics.gravity`, `wallBounce`, `floorBounce` |
| Left wall: energy kept in each rebound | `physics.sideWallBounce` (0.96 = 4% loss) |
| How easily shots reach the left wall | `aim.leftRange` |
| How often balls can be volleyed | `physics.deepFrom`, `physics.deepAlways` |
| Size of the paddle (drawing and hitting area) | `player.bladeSize` |
| Extra hitting area around the blade | `player.hitTolerance` (0.1 = 10%) |
| Depth at which the ball can be hit | `player.zoneFront`, `player.zoneBack` |
| Time margin of a swing | `player.swingWindow`, `player.swingBuffer` (seconds) |
| Streaks that show a message | `streakMessages` (they never give points) |
| Pause after a mistake | `modes.<mode>.restart` (seconds) |
| What is shown during the match | `modes.<mode>.hud` |
| Lives and match length | `modes.<mode>.lives`, `modes.<mode>.duration` |
| Court size and red line | `court` |
| Colours of the court | `colors` |
| Any text, also the WhatsApp and share messages | `translations.js` (see below) |
| Website, WhatsApp number and map of courts | `brand` |
| How the paddle follows the finger | `touch.mode`: `'relative'` (default) or `'absolute'`, with the paddle `touch.offsetY` pixels above the finger |
| Less sharpness on slow devices | `performance.adaptive` (`false` turns it off) |

The modes are `training`, `challenge` and `survival`.

Change one value at a time and play a match before changing the next one. For an easier game, start with `player.hitTolerance` (for example `0.2`).

The menu colours are at the top of `style.css`, under `:root`.

## Languages and texts

The game is in Spanish and English. All the texts are in `translations.js`, one block per language, and both blocks have the same keys. Nothing is translated online.

**Which language is shown**

1. The one the player chose before, if there is one.
2. Otherwise, the first language of the browser's list that the game has (`es-UY`, `es-ES`... show Spanish).
3. Otherwise, English. To change it, edit `FALLBACK_LANGUAGE`.

The choice is saved in `localStorage` as `fronton_language` (`es` or `en`) only when the player uses the selector. Changing the language never touches the score, the match, the records or the other settings.

**Change a text**

Find it in `translations.js` and edit it in both languages. The texts in `index.html` are only a copy of the Spanish ones that is replaced when the page opens, so editing them there has no effect.

- `{count}`, `{points}` and other names in braces are replaced by the game. Keep them, but you can move them inside the sentence.
- `{ one: 'punto', other: 'puntos' }` are the singular and the plural. The game picks one using `{count}`.
- `''` hides that line in that language. The Spanish help uses it for the explanations that were added only in English.
- Write apostrophes as `\'` inside the quotes: `'Time\'s Up!'`.

The names CLASSIC, FIRE and CONTROL and the word RIVAL are the same in every language. They are in `CONFIG`.

**Add a language (for example, Portuguese)**

1. In `translations.js`, copy the whole `en: { ... }` block and paste it after the last one, separated by a comma.
2. Rename it `pt`, set `languageName: 'Português'` and translate the texts.

That is all: the selector, the detection of the browser and the plurals work by themselves. Then check that the longer texts fit on a phone, above all the selector with three languages and the scoreboard of the match.

**Add a text**

Create the key in every language, for example `menu.news`, and use it:

```html
<button data-i18n="menu.news">Novedades</button>
<button data-i18n-attr="aria-label:menu.news">...</button>
```

```js
t('menu.news')                          // the text
t('feedback.streak', { count: 10 })     // with a value
```

`getLanguage()`, `setLanguage('en')` and `updateInterfaceLanguage()` can also be used from the browser console.

**If a translation is missing**, the player sees the text in English (or in Spanish if it is missing in English), never the key. On your computer the console (F12) shows a warning with the list of missing keys.

### Match against the rival ("Partido individual")

Both players share the court and take turns hitting the ball to the front wall. The first to 11 points with a lead of 2 wins. Whoever wins a rally serves the next one, and the first server is random. When it is your serve, swing to start; after 6 seconds it is automatic.

All its settings are in `CONFIG.duel`:

| I want to change... | Edit |
|---|---|
| Points needed to win, and the lead | `duel.points`, `duel.lead` |
| How long the rival takes to react | `duel.levels.<level>.reaction` (milliseconds) |
| How fast it runs | `speed`, `acceleration` |
| How often it fails | `mistakeChance`, `positionError`, `shotError` |
| How it plays | `leftWallChance`, `angledChance`, `volleyChance`, `shotSpeed` |
| Speed of the ball in that level | `tempo`, `tempoMax` |
| How much a long rally speeds up | `rallyGain` |
| Word printed on its paddle | `duel.label` |

The levels are `easy`, `medium` and `hard`. To make one easier, raise `mistakeChance` first. The rules are in the `MatchManager` class and the rival in `BotPlayer`.

"Errores no forzados" counts your own shots that hit below the red line, go out or touch the floor before the front wall. A match that you leave before the end is not saved.

### How scoring works

**One valid return = one point.** A return is valid when the ball reaches the front wall above the red line. Volleys, shots off the left wall and shots after one bounce are all worth the same, with every paddle. There are no bonuses or multipliers, the serve gives no points, and a mistake never takes points away.

| Mode | Points | It ends |
|---|---|---|
| Entrenamiento | 1 per valid return | When the player wants |
| Desafío de 60 segundos | 1 per valid return | After 60 seconds of play. Mistakes do not stop the clock, only the pause does |
| Supervivencia | 1 per valid return | After 3 mistakes |
| Partido individual | 1 per rally won | At 11 points with a lead of 2 |

The names of the modes change with the language. Messages such as "¡Volea!" or "¡10 golpes consecutivos!" are only words. The difficulty goes up with the number of valid returns (`difficulty.returnsPerLevel`), not with the score.

## Change the picture of a paddle

Each model in `CONFIG.paddles` has a picture in `assets/optimized/`, cut out from the photos of the real paddles. To use another one:

1. Prepare a PNG or WebP with a **transparent background** and the handle pointing down. A size of 506 × 1100 pixels fits exactly.
2. Inside it, the blade goes from 29 to 803 pixels from the top, is 406 pixels wide, and its axis is at the centre (253). The hitting area has that shape, so the picture must match it.
3. Save it in `assets/optimized/` and write its path in the model:

   ```js
   image: 'assets/optimized/my-paddle.webp', imageScale: 1, imageX: 0, imageY: 0,
   ```

4. If it is not aligned, adjust `imageScale` (size) and `imageX` / `imageY` (pixels). Press F3 during a match to see the hitting area.

`prints` is what is printed on the wood: the official logo (`logo`) or the wolf (`wolf`), with its place and size. If the logo is already in your picture, use `prints: []`. The rival uses the same pictures without prints, with the word RIVAL.

Names of files are case-sensitive on Vercel. If a picture is missing, the game uses a drawing.

## Add a new paddle model

Copy one block inside `CONFIG.paddles`, paste it after the last one and change its values:

```js
{
  id: 'pro', name: 'PRO',                  // the id must be unique
  stats: { power: 85, control: 80, agility: 70 },   // bars shown, 0 to 100
  play: {
    power: 1.08,    // ball speed (1 = normal)
    blade: 1.05,    // blade size: drawing and hitting area (bigger = easier)
    error: 0.2,     // random deviation of the shots, in metres
    follow: 22      // how quickly it follows the mouse or finger
  },
  art: 'classic',   // drawing: 'classic', 'fire' or 'control'
  image: null, imageScale: 1, imageX: 0, imageY: 0,   // null = drawing
  prints: [{ image: 'logo', x: 0, y: 0.5, width: 0.86 }],
  label: { y: 0.1, length: 1.95 }                     // word RIVAL
}
```

Separate the blocks with commas. Then write its description in `translations.js`, in every language, inside `paddles.descriptions` and with the same id (`pro: '...'`). The new card appears by itself on the selection screen.

`stats` is only what the player sees, while `play` is what changes the game. Keep them consistent with each other. These are fictional values for the game, not specifications of the real products.

## Installable application (PWA)

The game can be installed from its web address, without any store. It then opens in its own window, works without internet and updates itself.

### Publish an update (important)

**Every time you change any file of the game, run this before uploading it to GitHub:**

```
node tools/update-version.js
```

It needs Node.js, but nothing has to be installed. It calculates a code from the content of the game and writes it in `sw.js`, in `BUILD`. It also warns if a file of the lists does not exist.

**Without Node.js:** open `sw.js` and change `CACHE_VERSION` by hand, for example from `'v1.0.0'` to `'v1.0.1'`. Any different text works.

If you do neither, the new visitors see the changes, but **the people who already opened the game keep the previous version**.

Optional: in Vercel, **Settings → Build & Deployment → Build Command**, you can write `node tools/update-version.js` so that it happens in each deployment. This has not been tested on Vercel; check it with a test deployment first.

### How players receive it

1. The game looks for a new version when it starts, and when the player returns to it after 30 minutes or more (`updateCheckMinutes` in `pwa.js`).
2. The new version is downloaded completely, apart from the one in use. If a main file fails, or another version is published during the download, it is discarded.
3. The notice "Hay una nueva versión disponible" appears only in the menus, never during a match or its pause.
4. With **Actualizar**, the game reloads once. If another window has a match open, it asks to finish it first. With **Más tarde**, the notice returns the next time the game starts. The new version is also used by itself after every window of the game has been closed.

Records, paddle, language and settings are in `localStorage`, and the updates never touch them.

### Install it

- **Android (Chrome, Edge, Samsung Internet):** **Instalar aplicación** in the main menu. If the browser does not offer it, the button shows the steps.
- **iPhone and iPad:** Apple does not allow an install button, so it shows the steps: Safari, Share, "Agregar a pantalla de inicio".
- **Computer (Chrome, Edge):** the same button, or the icon at the end of the address bar. Safari on a Mac (version 17 or later) uses File → Add to Dock.

The button is hidden when the game is already installed and open as an application, inside an `iframe`, without `https`, and in browsers that cannot install (such as Firefox on a computer).

**Records when installing.** On Android and computers, the application uses the same data as the browser that installed it. On iPhone and iPad, the application has its own storage: it starts without the records made in Safari, and there is no way to move them automatically. Other browsers and devices always have separate data. Deleting the site data of the browser also deletes the records.

### Offline

On the first visit the game saves its files in the browser (`CORE_ASSETS` and `OPTIONAL_ASSETS` in `sw.js`, about 500 KB). From then on it opens from that copy. All the modes, sounds, records, languages and the scorecard work offline. WhatsApp, the map and the website need a connection, and the game says so.

**If you add a file** (a picture of a paddle, for example), add its path to one of those lists. If the game cannot run without it, use `CORE_ASSETS`; otherwise `OPTIONAL_ASSETS`. Only files of the game are saved, never other websites.

### Test it on your computer

With Live Server the offline copy is **off**, so that you always see your last changes.

1. Add `?pwa=1` to the address (`http://127.0.0.1:5500/?pwa=1`), or set `enableOnLocalhost: true` at the top of `pwa.js` while you test. Set it back to `false` later.
2. Press F12 and open **Application**:
   - **Manifest:** name, icons and possible errors.
   - **Service workers:** state of the copy. **Unregister** removes it.
   - **Cache storage → fronton-racket-challenge-...:** saved files.
3. **To test offline:** stop Live Server (or choose **Offline** in the **Network** tab) and reload.
4. **To go back to normal:** open the address without `?pwa=1`. The copy is removed and the records stay.

Do not use **Clear site data** to remove the copy: it also deletes the records.

A phone connected to `http://YOUR-COMPUTER-IP:5500` cannot install the game, because that address has no `https`. Use a test deployment of Vercel.

### Change the icons

Replace these files in `assets/optimized/` keeping their names and sizes, and publish a new version. Use a solid background and square corners: each system rounds them.

| File | Size | Use |
|---|---|---|
| `icon-192.png`, `icon-512.png` | 192, 512 | Android and computers |
| `maskable-512.png` | 512 | Android, cut as a circle or other shapes. Keep the logo inside a central circle of 409 pixels |
| `apple-touch-icon.png` | 180 | iPhone and iPad |
| `favicon-32.png` | 32 | Browser tab |

Phones may take days to change the icon of an installed application. On an iPhone it has to be installed again.

### If someone sees an old version

1. Check that `node tools/update-version.js --check` says "Up to date" and that `sw.js` was published.
2. Open `https://YOUR-GAME/sw.js` and compare `BUILD` with yours.
3. Close all the windows of the game and open it again.
4. As a last resort, on a computer: F12 → **Application → Service workers → Unregister**, and reload. The records are kept.

Once people have installed the game, do not change its address or the `id` of the manifest: it would become a different application. And do not delete `sw.js`: the installed games would stop receiving updates.

## Deploy to Vercel

Before publishing, run `node tools/update-version.js` (see above).

**With GitHub (recommended):**

1. Upload this folder to a GitHub repository.
2. In Vercel choose **Add New → Project** and import the repository.
3. Set **Framework Preset** to **Other**. Leave the build command and the output directory empty.
4. Press **Deploy**. Each later change you push is published automatically.

**From the terminal** (needs Node.js), inside this folder:

```
npx vercel          # test version
npx vercel --prod   # final version
```

Create it as a **new project**, so that it does not replace your current website.

## Add it to your existing website

**Option 1: a link.** This is the simplest and works best on phones, because the game uses the full screen.

```html
<a href="https://YOUR-GAME.vercel.app">Jugá Fronton Racket Challenge</a>
```

**Option 2: a folder of your site.** Copy `index.html`, `style.css`, `translations.js`, `game.js`, `pwa.js`, `sw.js`, `manifest.webmanifest` and the `assets` folder into a new folder such as `juego`, so they do not overwrite your site's own files. The game is then at `https://fronton-racket.vercel.app/juego/`. If your site uses a framework such as Next.js or Vite, put the folder inside `public` and link to `/juego/index.html`. In that case copy the rules of `vercel.json` to the one of your site, with the new paths (`/juego/sw.js` and `/juego/manifest.webmanifest`), and in the manifest change `"id": "./"` to `"id": "/juego/"`, so that it does not share the identity of your main site.

**Option 3: inside a page.**

```html
<iframe
  src="https://YOUR-GAME.vercel.app"
  title="Fronton Racket Challenge"
  allow="web-share; clipboard-write; autoplay"
  style="width: 100%; height: 80vh; border: 0"
></iframe>
```

With this option the shared link is the address of the game, not of the page that contains it. Some browsers may not keep the records of a game embedded from another domain.

## See the collisions (debug mode)

Press **F3** during a match. It is off by default and turns off again when you reload the page. You can also press it while the game is paused.

- **White outline:** the drawn blade.
- **Yellow outline:** the real hitting area, with the tolerance. It turns green when the ball can be hit.
- **Red circle:** the collision size of the ball.
- **Blue, white and pink frames:** start of the hitting zone, position of the paddle, and end of the zone.
- **Panel:** distance from the ball to the paddle, positions, swing time and last hit.

The hitting area comes from the outline in `PaddleArt.bladePath`. If you change a picture, press F3 to check that the white outline matches it.

## Data and privacy

Records and preferences are saved only in the player's browser (`localStorage`). The game does not collect or send personal information.

| Key | What it contains |
|---|---|
| `fronton_language` | Language chosen by the player: `es` or `en` |
| `fronton_scoring_v2` | Records of the current scoring system |
| `fronton-racket-challenge` | Matches against the rival, longest streak, matches played, paddle, sound and beginner help. Its `records` field keeps the records of the old scoring system, which the game no longer shows or compares |

To erase the records while testing, run this in the browser console and reload:

```js
localStorage.removeItem('fronton_scoring_v2')
localStorage.removeItem('fronton-racket-challenge')
```

## If something does not work

- **There is no sound.** Browsers allow sound only after the first click or tap. Also check the M key and the phone's silent switch.
- **The game is paused by itself.** This happens when you change tab or window, or leave fullscreen, so that nobody loses a life while away. It never resumes alone: press Esc, P or **Continuar**.
- **Esc does not resume in fullscreen.** The browser uses Esc to leave fullscreen. The match stays paused; press Esc once more to continue.
- **A change in `game.js` breaks the game.** Press F12 and read the **Console**. The usual cause is a missing comma or quotation mark in `CONFIG`. The same happens with `translations.js`.
