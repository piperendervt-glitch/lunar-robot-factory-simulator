#!/bin/sh
# Films the takes the promo is cut from. Run from the repository root after `node build.mjs`.
# Each take drives the built game in headless Chrome with real mouse and keyboard input.
# Coordinates are CSS pixels in a 1600x900 view with the default camera of each start.
# build.py cuts by the marks (mark:<name>), so a take can be filmed again without retiming the edit.
#   sh tools/promo/takes.sh            films every take
#   sh tools/promo/takes.sh s7 s9      films only those
set -e
D=logs/promo
PROF="$(pwd)/$D/prof-photo"
cap() { PYTHONUNBUFFERED=1 PYTHONIOENCODING=utf-8 python tools/promo/cap.py "$@"; }
want() { [ -z "$TAKES" ] || case " $TAKES " in *" $1 "*) true ;; *) false ;; esac; }
TAKES="$*"

# once per profile: English, the photoreal level, and 30 frames a second like the video
if [ ! -d "$PROF" ]; then
  cap $D/setup "$PROF" "btn:⚙" wait:1200 "btn:English" wait:1500 dkey:graphics wait:1200 dkey:gPreset:photoreal wait:8000 \
    'pick:select[data-graphics="cap"]=30' wait:800 dkey:close wait:500
fi

# s3: title, the whole opening flight, then the first steps on the surface
if want s3; then
cap $D/s3 "$PROF" cursor:off rec:on mark:title wait:3000 rec:off cursor:on "btn:From the first landing" wait:1500 "btn:Launch a new mission" \
  cursor:off subs:off rec:on mark:flight "waitbtn:Take control,130000" mark:flightend wait:1200 rec:off cursor:on "btn:Take control" \
  rec:on mark:surface wait:2500 drag:700,700,560,650,2600 wait:800 drag:560,650,700,700,2600 wait:2000 mark:select click:940,500 wait:2500 \
  mark:dig rclick:700,650 wait:1200 "btn:10×" wait:19000 mark:unload rclick:878,405 wait:27000 "btn:1×" wait:600 \
  mark:sieve "btn:Sieve" wait:1500 "btn:Turn on" wait:1000 "btn:100×" wait:14000 "btn:1×" wait:800 \
  mark:build click:182,845 wait:2000 move:1130,400 wait:1600 move:1060,440 wait:1600 mark:place click:1060,440 wait:2500 key:Escape wait:800 \
  mark:sinter "btn:1,000×" wait:13000 "btn:1×" wait:3000 rec:off
fi

# s4: a developed base seen from all sides
if want s4; then
cap $D/s4 "$PROF" "btn:Ready for Ryugu" wait:2000 "btn:Start here" wait:22000 subs:off move:800,600 rec:on mark:base wait:800 \
  wheel:800,450,240,3 wait:900 mdrag:560,470,1040,440,6500 wait:700 drag:900,620,680,500,2600 wait:900 wheel:820,430,-240,2 wait:1500 rec:off
fi

# s5: the build menu with its pictures: categories, the enlarged picture, the two filters, search by name
if want s5; then
cap $D/s5 "$PROF" "btn:Ready for Ryugu" wait:2000 "btn:Start here" wait:22000 subs:off key:c wait:1800 move:800,300 rec:on mark:menu wait:1500 \
  mark:structure xbtn:Structure wait:1900 mark:power xbtn:Power wait:3900 mark:logistics xbtn:Logistics wait:3900 mark:spaceport xbtn:Spaceport wait:3300 \
  mark:production xbtn:Production wait:1300 mark:hover move:596,346 wait:2800 move:800,300 wait:500 \
  mark:filter "xbtn:Materials in hand" wait:2400 "xbtn:Missing items" wait:2400 xbtn:All wait:700 mark:search click:640,144 wait:500 type:rail wait:2600 rec:off
fi

# s6: Ryugu as a whole, then the robot waiting above it
if want s6; then
cap $D/s6 "$PROF" "btn:Above Ryugu · direct from Earth" wait:2000 "btn:Start here" wait:22000 subs:off click:374,845 wait:2000 "sum:Ryugu" wait:1500 \
  "btn:Plan a flight or check status" wait:3500 "btn:All of Ryugu" wait:4500 move:700,600 rec:on mark:body wait:800 adrag:760,450,360,430,5500 wait:1200 \
  wheel:640,450,-240,2 wait:1500 mark:close "btn:Close up" wait:3500 adrag:700,520,480,480,3500 wait:1200 rec:off
fi

# s7: how demanding the game is (the three levels, then three single switches), then planning for the polar night
if want s7; then
cap $D/s7 "$PROF" "btn:Launch details" wait:2500 move:700,500 rec:on mark:realism wait:1200 dkey:level:standard wait:1300 dkey:level:realistic wait:1300 dkey:level:intro wait:1100 \
  mark:details dkey:details wait:700 "txt:Wear & servicing" wait:500 "txt:Radio outages" wait:500 "txt:Radiation" wait:2200 mark:realismend rec:off dkey:details wait:800 \
  "btn:Annual projects" wait:2500 rec:on mark:winter wait:1500 mark:atlas "xbtn:Solar atlas" wait:2800 mark:night "xbtn:Longest night" wait:2800 mark:shadow "xbtn:Permanent shadow" wait:2800 \
  mark:outlook "xbtn:Winter outlook" wait:3500 mark:storage "xbtn:Storage & towers" wait:4500 rec:off
fi

# s8: choosing a route to Ryugu on the orbit chart
if want s8; then
cap $D/s8 "$PROF" "btn:Ready for Ryugu" wait:2000 "btn:Start here" wait:22000 subs:off click:374,845 wait:2000 "sum:Ryugu" wait:1500 rec:on mark:desk \
  "btn:Plan a flight or check status" wait:3500 click:957,373 wait:2800 "btn:Direct from Earth" wait:2800 rec:off
fi

# s9: seed factories. The save is the moment before the fourth workshop is separated in the trial of docs/seed50.md
# (developed base, commands only). Make it with a copy of tests/seed50-through.mjs that also saves the world just
# before its last connect(4), and put it in logs/promo/saves/through-before4.json.
# Filmed: the set of twelve, separating it, an order and a production plan for the new workshop, the growth gauges.
# Then days are let pass until the low polar Sun lights the yard (day 1,000), and the camera goes round the four workshops.
if want s9; then
cap $D/s9 "$PROF" load:$D/saves/through-before4.json dkey:resume wait:14000 subs:off \
  dkey:production wait:1500 "sum:Seed factories" wait:1000 "sum:Assign installed machines" wait:800 "into:details[data-section=connect]" wait:1500 move:820,430 \
  rec:on mark:set wait:3200 mark:run dkey:factory:connect:0 wait:1500 "into:#station-195" wait:2600 \
  mark:order "pick:#batch-195=mold" wait:900 dkey:factory:once:195 wait:1900 \
  mark:plan "pick:#plan-recipe-195=mold" wait:600 "fill:#plan-target-195=2" wait:600 dkey:productionPlan:add:195 wait:2600 rec:off \
  "into:details[data-section=growth]" wait:900 "sum:Seed factory growth" wait:1500 move:700,300 \
  rec:on mark:gauges wait:1000 move:907,165 wait:1500 move:1000,165 wait:1300 move:420,350 wait:1500 move:430,405 wait:1700 rec:off \
  key:Escape wait:800 dkey:speed:10000 "until:200000,document.body.innerText.includes('1,000d')" dkey:speed:1 wait:6000 \
  wheel:800,450,240,3 wait:900 mdrag:500,450,800,450,1500 wait:600 mdrag:500,450,800,450,1500 wait:900 dkey:speed:100 wait:6000 move:800,640 \
  rec:on mark:yard wait:600 mdrag:640,470,880,445,7000 wait:900 rec:off dkey:speed:1 wait:500
fi

# Timing shifts a little between runs, so look at each take before cutting:
#   python tools/promo/sheet.py logs/promo/s7 0 40 1 6
# and adjust the clip list at the top of build.py if a scene moved within its mark.
