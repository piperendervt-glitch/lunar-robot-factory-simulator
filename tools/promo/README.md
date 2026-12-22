# Promo video

Scripts that film the English promo from the built game and cut it together.
Nothing here is part of the game. Takes, narration takes and the finished
video are written to `logs/promo/`, which is not tracked.

## Steps

1. `node build.mjs` so `play/LunarRobotFactorySimulator.html` is current.
2. `sh tools/promo/takes.sh` films seven takes (`s3` to `s9`) with `cap.py`.
   It plays the game in headless Chrome with real mouse and keyboard input and
   saves every painted frame with its time. The game is muted while filming.
   The first run sets its Chrome profile to English, the photoreal graphics
   level and a 30 fps limit. `sh tools/promo/takes.sh s5 s9` films only those
   takes. Film with nothing else running: a test run beside it delays the
   pictures in the build menu and brings up the slow-rendering notice.
   Take `s9` (seed factories) starts from a save of the trial in
   `docs/seed50.md`, taken just before the fourth workshop is separated; the
   comment above that take says how to make it.
3. `node tools/audiogen/eleven.mjs tools/promo/narration.json` records the eight
   narration lines in the operator's voice. Then give each take the same radio
   sound as the in-game lines and save it as `logs/promo/voice/<id>.wav`:

   ```
   ffmpeg -i promo-01.mp3 -af "highpass=f=320,lowpass=f=3600,acompressor=threshold=-20dB:ratio=4:attack=5:release=80:makeup=4,loudnorm=I=-18:TP=-2" -ac 1 -ar 44100 promo-01.wav
   ```
4. `python tools/promo/build.py` writes
   `logs/promo/LunarRobotFactorySimulator-promo-en.mp4` (1920x1080, 30 fps).
   The clip list at the top of `build.py` gives each clip as seconds after a
   mark that `takes.sh` set in the take. Look at a new take before cutting
   (`python tools/promo/sheet.py logs/promo/s7 0 40 1 6`): the opening flight in
   particular starts a few seconds apart from run to run. The build stops if a
   clip comes out shorter than planned.

## What the edit does

- Scenes: title, launch to touchdown, first steps on the surface, the build
  menu's pictures, filters and search, what can be built, seed factories,
  Ryugu, difficulty settings, planning for the polar night, closing card.
- Wording: a factory automation game in development. The video and its page
  text carry no link, no price and no claim about realism.
- Voice: the game's own English lines (`opening-01`, `opening-06`,
  `guide-welcome`, `guide-first`) and the eight lines in `narration.json`.
- Panels and dialogs are enlarged 1.2 times so their text can be read on a
  phone (the `zoom` column of the clip list).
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
- `python tools/promo/describe.py` writes the title and description for the
  video page in both languages, with chapter times from the last build.
- `python tools/promo/thumbshot.py <game html> <profile> <out dir> <steps...>`
  saves 2560x1440 stills of the developed base with every screen element
  hidden. With `resume` as the first step it opens the profile's own save
  instead. `python tools/promo/thumbnail.py <still.png> <out dir>` adds the
  headline and writes `thumbnail-en.jpg` and `thumbnail-ja.jpg` (1920x1080).
  The still used is the yard of four workshops that take `s9` leaves in the
  filming profile: `resume z240x3 r300,0 r300,0 z-240x1 r0,-30 r0,-30 s:d`,
  then cropped to 2253x1267 from (0,160) so less of the picture is black sky.
- `python tools/promo/page.py` writes `logs/promo/page/`: one page with a
  1280x720 copy of the video, the title and description texts, both
  thumbnails and both subtitle files.
