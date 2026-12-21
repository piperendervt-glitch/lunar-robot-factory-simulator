#!/bin/sh
# Films the takes the promo is cut from. Run from the repository root after `node build.mjs`.
# Each take drives the built game in headless Chrome with real mouse and keyboard input.
# Coordinates are CSS pixels in a 1600x900 view with the default camera of each start.
set -e
D=logs/promo
PROF="$(pwd)/$D/prof-en"
cap() { PYTHONUNBUFFERED=1 PYTHONIOENCODING=utf-8 python tools/promo/cap.py "$@"; }

# once per profile: switch the game to English
cap $D/lang "$PROF" "btn:⚙" wait:1200 "btn:English" wait:1200 "btn:Close" wait:500

# s3: title, the whole opening flight, then the first steps on the surface
cap $D/s3 "$PROF" cursor:off rec:on mark:title wait:3000 rec:off cursor:on "btn:From the first landing" wait:1500 "btn:Launch a new mission" \
  cursor:off subs:off rec:on mark:flight "waitbtn:Take control,130000" mark:flightend wait:1200 rec:off cursor:on "btn:Take control" \
  rec:on mark:surface wait:2500 drag:700,700,560,650,2600 wait:800 drag:560,650,700,700,2600 wait:2000 mark:select click:940,500 wait:2500 \
  mark:dig rclick:700,650 wait:1200 "btn:10×" wait:19000 mark:unload rclick:878,405 wait:27000 "btn:1×" wait:600 \
  mark:sieve "btn:Sieve" wait:1500 "btn:Turn on" wait:1000 "btn:100×" wait:14000 "btn:1×" wait:800 \
  mark:build click:182,845 wait:2000 move:1130,400 wait:1600 move:1060,440 wait:1600 mark:place click:1060,440 wait:2500 key:Escape wait:800 \
  mark:sinter "btn:1,000×" wait:13000 "btn:1×" wait:3000 rec:off

# s4: a developed base seen from all sides
cap $D/s4 "$PROF" "btn:Ready for Ryugu" wait:2000 "btn:Start here" wait:16000 subs:off move:800,600 rec:on mark:base wait:800 \
  wheel:800,450,240,3 wait:900 mdrag:560,470,1040,440,6500 wait:700 drag:900,620,680,500,2600 wait:900 wheel:820,430,-240,2 wait:1500 rec:off

# s5: the build menu with its pictures: categories, the enlarged picture, the two filters, search by name
cap $D/s5 "$PROF" "btn:Ready for Ryugu" wait:2000 "btn:Start here" wait:16000 subs:off key:c wait:1800 move:800,300 rec:on mark:menu wait:1500 \
  xbtn:Structure wait:1900 xbtn:Power wait:1900 xbtn:Logistics wait:1900 xbtn:Spaceport wait:1900 xbtn:Production wait:1300 mark:hover move:596,346 wait:2800 move:800,300 wait:500 \
  mark:filter "xbtn:Materials in hand" wait:2400 "xbtn:Missing items" wait:2400 xbtn:All wait:700 mark:search click:640,144 wait:500 type:rail wait:2600 rec:off

# s6: Ryugu as a whole, then the robot waiting above it
cap $D/s6 "$PROF" "btn:Above Ryugu · direct from Earth" wait:2000 "btn:Start here" wait:16000 subs:off click:374,845 wait:2000 "sum:Ryugu" wait:1500 \
  "btn:Plan a flight or check status" wait:3500 "btn:All of Ryugu" wait:4500 move:700,600 rec:on mark:body wait:800 adrag:760,450,360,430,5500 wait:1200 \
  wheel:640,450,-240,2 wait:1500 mark:close "btn:Close up" wait:3500 adrag:700,520,480,480,3500 wait:1200 rec:off

# s7: realism levels, then the plan for a winter without a reactor
cap $D/s7 "$PROF" "btn:Launch details" wait:2500 move:700,500 rec:on mark:realism wait:1500 click:272,128 wait:1500 click:372,128 wait:1500 click:1479,128 wait:1200 \
  move:300,405 wait:900 move:880,405 wait:900 move:1450,405 wait:900 move:600,505 wait:900 move:1180,640 wait:1200 mark:realismend click:1479,128 wait:800 rec:off \
  "btn:Annual projects" wait:2500 rec:on mark:winter wait:1500 "xbtn:Solar atlas" wait:2800 "xbtn:Longest night" wait:2800 "xbtn:Permanent shadow" wait:2800 \
  "xbtn:Winter outlook" wait:3500 "xbtn:Storage & towers" wait:2500 rec:off

# s8: choosing a route to Ryugu on the orbit chart
cap $D/s8 "$PROF" "btn:Ready for Ryugu" wait:2000 "btn:Start here" wait:16000 subs:off click:374,845 wait:2000 "sum:Ryugu" wait:1500 rec:on mark:desk \
  "btn:Plan a flight or check status" wait:3500 click:957,373 wait:2800 "btn:Direct from Earth" wait:2800 rec:off

# Timing shifts a little between runs, so look at each take before cutting:
#   python tools/promo/sheet.py logs/promo/s7 0 40 1 6
# and adjust the clip list at the top of build.py if a scene moved.
