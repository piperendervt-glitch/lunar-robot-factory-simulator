# Promo video

Scripts that film the English promo from the built game and cut it together.
Nothing here is part of the game. Takes, narration takes and the finished
video are written to `logs/promo/`, which is not tracked.

## How it is filmed

One picture at a time. The page runs on a clock that only the film script
moves (`shim.js` replaces the page's timers, animation frames and random
numbers). For each picture the script

1. moves the clock to the exact time of the picture and waits for the
   simulation worker,
2. draws the same instant 8 times, each through a slightly different part of
   the pixel, while the ray tracer keeps averaging (16 more samples a picture),
   and takes the mean in linear light,
3. reads the page back at 3840x2160 and hands it to ffmpeg.

Nothing is screen recorded, repeated or interpolated, so a slow picture costs
time but never smoothness. It also means that the video says nothing about how
fast the game runs. The surface, the descent and the title are ray traced; the
launch, the flight and Ryugu are not, because the game does not trace them.

## Steps

1. `node build.mjs --qa` so `play/qa.html` is current. Filming needs the test
   build, because it waits for the worker and sets the ray count.
2. `clips.py` holds the script: `TAKES` (what is done in each take, with marks)
   and `CLIPS` (which seconds after which mark are shown, in order).
   `python tools/promo/film.py plan s3` walks through a take at low quality and
   notes when each mark falls. Do that again whenever a take changes.
   `python tools/promo/film.py film s3 --draft 60` saves every sixtieth picture
   to check the framing, and `python tools/promo/film.py film s3` films the
   clips. A picture takes 1 to 3 seconds on an RTX 5060 Ti. The takes are `s3`
   to `s9`; two can be filmed side by side.
   Takes `s4` and `s9` start from saves of trial runs (`logs/promo/saves/`, not
   tracked). The save of `s9` is described in `docs/seed50.md`.
3. `node tools/audiogen/eleven.mjs tools/promo/narration.json` records the eight
   narration lines in the operator's voice. Then give each take the same radio
   sound as the in-game lines and save it as `logs/promo/voice/<id>.wav`:

   ```
   ffmpeg -i promo-01.mp3 -af "highpass=f=320,lowpass=f=3600,acompressor=threshold=-20dB:ratio=4:attack=5:release=80:makeup=4,loudnorm=I=-18:TP=-2" -ac 1 -ar 44100 promo-01.wav
   ```
4. `python tools/promo/build.py` writes
   `logs/promo/LunarRobotFactorySimulator-promo-en-4K60.mp4` and a 1920x1080
   copy, both at 60 pictures a second. It stops if a clip has a picture too few
   or if the finished film is not evenly timed.

## What the edit does

- Scenes: title, launch to touchdown, first steps on the surface, the build
  menu's pictures, filters and search, what can be built, seed factories,
  Ryugu, difficulty settings, planning for the polar night, closing card.
- Wording: a factory automation game in development. The video and its page
  text carry no link, no price and no claim about realism.
- Voice: the game's own English lines (`opening-01`, `opening-06`,
  `guide-welcome`, `guide-first`) and the eight lines in `narration.json`.
- Panels and dialogs are enlarged 1.2 times, and the seed factory panel 1.5
  times, so their text can be read on a phone (the `zoom` column of the clip
  list).
- Captions are drawn in the edit in the style of the in-game radio captions.
  The in-game captions are hidden while filming so they do not appear twice.
- Music: the game's flight, surface and title themes, each in its own part.
- The pointer in the footage is drawn by `film.py`, because headless Chrome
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
- `python tools/promo/thumbnail.py <still.png> <out dir>` adds the headline to
  a still and writes `thumbnail-en.jpg` and `thumbnail-ja.jpg` (1920x1080). The
  still comes from `python tools/promo/film.py film thumb`: the yard of four
  workshops, with every screen element hidden.
- `python tools/promo/page.py` writes `logs/promo/page/`: one page with a
  1280x720 copy of the video at 60 pictures a second, the two short films for X
  with their post texts, the title and description texts, both thumbnails and
  both subtitle files.

## For X

`python tools/promo/short.py` cuts a second, short film from the same clips:
under 60 seconds, 1920x1080 at 30 pictures a second, with the game's music but
no voice. Most people see a post with the sound off, so large lines in the picture tell the
story, once in Japanese and once in English. The first picture carries the
headline, because it stands for the film until it plays. The lines, the shots
and the post texts are at the top of `short.py`. The results are written to
`logs/promo/x/`. It needs the Noto Sans JP font as well.
