# Gameplay video

Films the game being played: a script moves the mouse, clicks, turns the wheel and types as a hand does, and every picture is filmed on a stopped clock with ray tracing (see [../promo](../promo/README.md) for the camera). Nothing in the game's state is changed from outside. The player reads from the page only where things are on the screen, and whether what it waits for has happened.

| File | What it does |
|---|---|
| `scenes.py` | What the player does, one function for each scene. `roll()` and `cut()` mark the stretches that are filmed |
| `player.py` | The hand: paths, pauses, drags, the wheel, typing, and the pointer drawn over the page |
| `sound.js` | Notes which recording the game plays when and how loud, instead of playing it |
| `play.py` | Plays a scene, quickly for a look (`try`) or picture by picture (`film`) |
| `build.py` | Joins the stretches, lays the noted sounds under them, writes the finished video |

```
npm ci
node build.mjs --qa
pip install playwright==1.63.0 numpy pillow
python tools/gameplay/play.py try base --lang ja            stills in logs/gameplay/ja
python tools/gameplay/play.py film base --lang ja           logs/gameplay/ja/base.00.mkv, ...
python tools/gameplay/build.py --lang ja                    logs/gameplay/ja/film.mp4 and film-1080.mp4
```

Without a GPU set `CHROME` to a Chrome or Chromium and add `--stub` to `try`: the 3D picture is then drawn only for the stills.

The list a browser opens for a `<select>` lies outside the page and is not in the picture.

`film_all.py` films all scenes in both languages, a few at a time, and skips what is done. A picture in 4K takes about a second, so allow a night.
