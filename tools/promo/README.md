# Promo video

Scripts that film the English promo from the built game and cut it together.
Nothing here is part of the game. Takes, narration takes and the finished
video are written to `logs/promo/`, which is not tracked.

## Steps

1. `node build.mjs` so `play/LunarRobotFactorySimulator.html` is current.
2. `sh tools/promo/takes.sh` films six takes (`s3` to `s8`) with `cap.py`.
   It plays the game in headless Chrome with real mouse and keyboard input and
   saves every painted frame with its time. The game is muted while filming.
3. `node tools/audiogen/eleven.mjs tools/promo/narration.json` records the seven
   narration lines in the operator's voice. Then give each take the same radio
   sound as the in-game lines and save it as `logs/promo/voice/<id>.wav`:

   ```
   ffmpeg -i promo-01.mp3 -af "highpass=f=320,lowpass=f=3600,acompressor=threshold=-20dB:ratio=4:attack=5:release=80:makeup=4,loudnorm=I=-18:TP=-2" -ac 1 -ar 44100 promo-01.wav
   ```
4. `python tools/promo/build.py` writes
   `logs/promo/LunarRobotFactorySimulator-promo-en.mp4` (1920x1080, 30 fps).

## What the edit does

- Scenes: title, launch to touchdown, first steps on the surface, what can be
  built, the build menu's pictures, filters and search, Ryugu, realism levels, the winter without a reactor, closing card.
- Voice: the game's own English lines (`opening-01`, `opening-06`,
  `guide-welcome`, `guide-first`) and the seven lines in `narration.json`.
- Captions are drawn in the edit in the style of the in-game radio captions.
  The in-game captions are hidden while filming so they do not appear twice.
- Music: the game's flight, surface and title themes, each in its own part.
- The pointer in the footage is drawn by `cap.py`, because headless Chrome
  paints none.

## Needs

Python with Playwright and Pillow, Google Chrome, ffmpeg, and the Segoe UI
fonts that ship with Windows (the caption font paths are in `build.py`).

## For the video page

- `python tools/promo/build.py --nocaptions` writes a second video with no
  captions in the picture, for players that show subtitle files.
- `python tools/promo/subtitles.py` writes `logs/promo/youtube/subtitles.en.srt`
  and `subtitles.ja.srt` from the spoken lines and times of the last build
  (`subtitles.ja.json` holds the Japanese lines). The `.above-captions.vtt`
  files are placed above the captions in the picture, for the build that has
  them.
- `python tools/promo/thumbshot.py <game html> <profile> <out dir> <steps...>`
  saves 2560x1440 stills of the developed base with every screen element
  hidden. `python tools/promo/thumbnail.py <still.png> <out dir>` adds the
  headline and writes `thumbnail-en.jpg` and `thumbnail-ja.jpg` (1920x1080).
  The still used: `z-240x2 r160,0 r160,0 r160,-40 z240x3 r200,0 r200,-30 z-240x1 s:b1`.
