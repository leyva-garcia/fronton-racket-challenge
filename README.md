# Fronton Racket Challenge

A browser fronton game that introduces people to the sport and to the handmade paddles of Fronton Racket (Montevideo, Uruguay).

It uses only HTML, CSS and JavaScript. There is nothing to install or build, and no server or external library is needed.

| File | What it contains |
|---|---|
| `index.html` | Screens, buttons and texts |
| `style.css` | Look of the menus and the on-screen information |
| `game.js` | The game. All settings are at the top, in `CONFIG` |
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
| How often balls can be volleyed | `physics.deepFrom`, `physics.deepAlways` |
| Size of the drawn paddle | `player.bladeSize` |
| How easy it is to hit the ball | `player.hitRadius`, `player.swingWindow` |
| Points and bonuses | `scoring` |
| Lives and match length | `modes.<mode>.lives`, `modes.<mode>.duration` |
| Court size and red line | `court` |
| Colours of the court | `colors` |
| Website, WhatsApp and messages | `brand` |

The modes are `training`, `challenge` and `survival`.

Change one value at a time and play a match before changing the next one. For an easier game, start with `player.hitRadius` (for example `0.7`).

The menu colours are at the top of `style.css`, under `:root`. The promotional text is in `index.html`, inside `promoTemplate`.

### How scoring works

- 10 points for each valid return.
- 5 more points if it was a volley.
- Every 5 returns in a row add a bonus: 5 points, then 10, then 15, up to 30. The FIRE paddle earns 50% more bonus.

## Replace the paddle drawings with photos

1. Prepare a **PNG with a transparent background**. The paddle must be vertical, with the handle pointing down. A size of 420 × 675 pixels fits exactly.
2. Place the centre of the blade at about 210 pixels from the left and 232 from the top, so that the hitting area matches the picture.
3. Create a folder called `img` next to `index.html` and save the picture there, for example `img/classic.png`.
4. In `game.js`, find the model in `CONFIG.paddles` and set its image:

   ```js
   image: 'img/classic.png', imageScale: 1, imageX: 0, imageY: 0
   ```

5. If the picture is not aligned, adjust it: `imageScale` makes it bigger or smaller, and `imageX` / `imageY` move it in pixels.

The photo is used in the match, the selection screen and the downloadable image. If the file is missing, the game uses the drawing.

Use Live Server or Vercel to test photos. If you open `index.html` with a double click, the browser blocks the image download when photos are used.

## Add a new paddle model

Copy one block inside `CONFIG.paddles`, paste it after the last one and change its values:

```js
{
  id: 'pro', name: 'PRO',                  // the id must be unique
  description: 'Texto que ve el jugador.',
  stats: { power: 85, control: 80, agility: 70 },   // bars shown, 0 to 100
  play: {
    power: 1.08,    // ball speed (1 = normal)
    radius: 1.05,   // hitting area (bigger = easier)
    blade: 1.05,    // size of the drawing
    error: 0.2,     // random deviation of the shots, in metres
    follow: 22,     // how quickly it follows the mouse or finger
    streak: 1       // streak bonus multiplier
  },
  art: 'classic',   // drawing: 'classic', 'fire' or 'control'
  image: null, imageScale: 1, imageX: 0, imageY: 0
}
```

Separate the blocks with commas. The new card appears by itself on the selection screen.

`stats` is only what the player sees, while `play` is what changes the game. Keep them consistent with each other. These are fictional values for the game, not specifications of the real products.

## Deploy to Vercel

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

**Option 2: a folder of your site.** Copy `index.html`, `style.css` and `game.js` (and `img`, if you use it) into a new folder such as `juego`, so they do not overwrite your site's own files. The game is then at `https://fronton-racket.vercel.app/juego/`. If your site uses a framework such as Next.js or Vite, put the folder inside `public` and link to `/juego/index.html`.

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

## Data and privacy

Records and preferences are saved only in the player's browser (`localStorage`). The game does not collect or send personal information.

To erase the records while testing, run this in the browser console and reload:

```js
localStorage.removeItem('fronton-racket-challenge')
```

## If something does not work

- **There is no sound.** Browsers allow sound only after the first click or tap. Also check the M key and the phone's silent switch.
- **The game is paused by itself.** This happens when you change tab or window, so that nobody loses a life while away.
- **A change in `game.js` breaks the game.** Press F12 and read the **Console**. The usual cause is a missing comma or quotation mark in `CONFIG`.
