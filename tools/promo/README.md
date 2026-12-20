# Promo video

Scripts that film the English promo from the built game and cut it together.
Nothing here is part of the game. Takes, narration takes and the finished
video are written to `logs/promo/`, which is not tracked.

## Steps

1. `node build.mjs` so `play/LunarRobotFactorySimulator.html` is current.
2. `sh tools/promo/takes.sh` films six takes (`s3` to `s8`) with `cap.py`.
   It plays the game in headless Chrome with real mouse and keyboard input and
   saves every painted frame with its time. The game is muted while filming.
3. `node tools/audiogen/eleven.mjs tools/promo/narration.json` records the six
   narration lines in the operator's voice. Then give each take the same radio
   sound as the in-game lines and save it as `logs/promo/voice/<id>.wav`:

   ```
   ffmpeg -i promo-01.mp3 -af "highpass=f=320,lowpass=f=3600,acompressor=threshold=-20dB:ratio=4:attack=5:release=80:makeup=4,loudnorm=I=-18:TP=-2" -ac 1 -ar 44100 promo-01.wav
   ```
4. `python tools/promo/build.py` writes
   `logs/promo/LunarRobotFactorySimulator-promo-en.mp4` (1920x1080, 30 fps).

## What the edit does

- Scenes: title, launch to touchdown, first steps on the surface, what can be
  built, Ryugu, realism levels, the winter without a reactor, closing card.
- Voice: the game's own English lines (`opening-01`, `opening-06`,
  `guide-welcome`, `guide-first`) and the six lines in `narration.json`.
- Captions are drawn in the edit in the style of the in-game radio captions.
  The in-game captions are hidden while filming so they do not appear twice.
- Music: the game's flight, surface and title themes, each in its own part.
- The pointer in the footage is drawn by `cap.py`, because headless Chrome
  paints none.

## Needs

Python with Playwright and Pillow, Google Chrome, ffmpeg, and the Segoe UI
fonts that ship with Windows (the caption font paths are in `build.py`).
