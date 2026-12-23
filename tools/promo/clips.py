# The takes and the clips the promo is cut from. film.py films exactly these pictures, build.py puts them together.
# Coordinates are CSS pixels in a 1600x900 view with the default camera of each start.
FPS = 60
TAKES = {
 # title, the whole opening flight, then the first steps on the surface
 's3': ['cursor:off', 'mark:title', 'wait:10500', 'cursor:on', 'btn:From the first landing',
  'cursor:off', 'subs:off', 'mark:flight', 'waitbtn:Take control,130000', 'mark:flightend', 'wait:1200', 'cursor:on', 'btn:Take control',
  'mark:surface', 'wait:400', 'camsave', 'cam:-2.4,-.5,1.6,.4,.42,19,48>-2.2,-.8,1.4,1.55,.16,12.6,48,9200', 'camback', 'wait:1600',
  'mark:select', 'click:940,500', 'wait:2500', 'mark:dig', 'rclick:700,650', 'wait:8900',
  'cursor:off', 'mark:digging', 'follow:0,.5,.05,.2,3.7,46>.5,.17,3.4,46,3400', 'key:h', 'mark:grip', 'follow:0,.45,1.25,.16,3.9,46>.75,.2,3.5,46,4400', 'key:h', 'camback', 'cursor:on',
  'btn:10×', 'wait:6000', 'btn:1×', 'wait:600', 'mark:unload', 'rclick:878,405', 'wait:900', 'move:300,560', 'wait:12500',
  'key:h', 'cursor:off', 'mark:tipping', 'follow:0,1,-.75,.3,4.6,46>-1.0,.34,4.1,46,4400', 'key:h', 'camback', 'cursor:on', 'btn:10×', 'wait:3000', 'btn:1×', 'wait:600',
  'mark:sieve', 'btn:Sieve', 'wait:1500', 'btn:Turn on', 'wait:1000', 'btn:100×', 'wait:14000', 'btn:1×', 'wait:800',
  'mark:build', 'click:182,845', 'wait:2000', 'move:1130,400', 'wait:1600', 'move:1060,440', 'wait:1600', 'mark:place', 'click:1060,440', 'wait:2500', 'key:Escape', 'wait:800',
  'btn:1,000×', 'mark:sinter', 'cam:.2,-.2,1.3,1.0,.36,11,48>.9,0,1.2,1.75,.28,8.6,48,13000', 'btn:1×', 'wait:500'],
 # a developed base in low sunlight with the screen elements hidden (key H): solar arrays, ropeway, mass driver, then round the ship.
 # The save is the base of the start 'Above Ryugu, direct from Earth', let run by commands until day 1,859.
 's4': ['load:logs/promo/saves/base-day1859.json', 'dkey:resume', 'wait:1500', 'subs:off', 'cursor:off', 'key:h', 'wait:600',
  'mark:solar', 'cam:2.8,.3,1.6,2.66,.25,12.6,44>3.5,.3,1.5,2.42,.3,11.2,44,3000', 'mark:rope', 'cam:3.6,-13.2,1.2,2.52,.22,15.5,44>4,-13.8,.9,2.3,.27,13.6,44,3000',
  'mark:driver', 'cam:-5,-27,2,2.34,.17,26,44>-5,-27.6,1.6,2.1,.22,23.5,44,3000', 'mark:round', 'cam:1.6,-3.4,1.1,-2.56,.31,20.5,44>-.6,-.6,1.7,-3.02,.13,16.5,44,5600'],
 # the build menu with its pictures: categories, the enlarged picture, the two filters, search by name
 's5': ['btn:Ready for Ryugu', 'wait:6000', 'subs:off', 'key:c', 'wait:1800', 'move:800,300', 'mark:menu', 'wait:1500',
  'mark:structure', 'xbtn:Structure', 'wait:1900', 'mark:power', 'xbtn:Power', 'wait:3900', 'mark:logistics', 'xbtn:Logistics', 'wait:3900', 'mark:spaceport', 'xbtn:Spaceport', 'wait:3300',
  'mark:production', 'xbtn:Production', 'wait:1300', 'mark:hover', 'move:596,346', 'wait:2800', 'move:800,300', 'wait:500',
  'mark:filter', 'xbtn:Materials in hand', 'wait:2400', 'xbtn:Missing items', 'wait:2400', 'xbtn:All', 'wait:700', 'mark:search', 'click:640,144', 'wait:500', 'type:rail', 'wait:3200'],
 # Ryugu as a whole, then the robot waiting above it
 's6': ['btn:Above Ryugu · direct from Earth', 'wait:6000', 'subs:off', 'click:374,845', 'wait:2000', 'sum:Ryugu', 'wait:1500',
  'btn:Plan a flight or check status', 'wait:3500', 'btn:All of Ryugu', 'wait:4500', 'move:700,600', 'mark:body', 'wait:800', 'adrag:640,450,820,436,5500', 'wait:1200',
  'wheel:640,450,-240,2', 'wait:1500', 'mark:close', 'btn:Close up', 'wait:3500', 'adrag:700,520,590,500,3500', 'wait:2200'],
 # how demanding the game is (the three levels, then three single switches), then planning for the polar night
 's7': ['btn:Launch details', 'wait:2500', 'move:700,500', 'mark:realism', 'wait:1200', 'dkey:level:standard', 'wait:1300', 'dkey:level:realistic', 'wait:1300', 'dkey:level:intro', 'wait:1100',
  'mark:details', 'dkey:details', 'wait:700', 'txt:Wear & servicing', 'wait:600', 'txt:Radio outages', 'wait:600', 'txt:Radiation', 'wait:3200', 'mark:realismend', 'dkey:details', 'wait:800',
  'btn:Annual projects', 'wait:2500', 'mark:winter', 'wait:1500', 'mark:atlas', 'xbtn:Solar atlas', 'wait:2800', 'mark:night', 'xbtn:Longest night', 'wait:2800', 'mark:shadow', 'xbtn:Permanent shadow', 'wait:2800',
  'mark:outlook', 'xbtn:Winter outlook', 'wait:3500', 'mark:storage', 'xbtn:Storage & towers', 'wait:5500'],
 # choosing a route to Ryugu on the orbit chart
 's8': ['btn:Ready for Ryugu', 'wait:6000', 'subs:off', 'click:374,845', 'wait:2000', 'sum:Ryugu', 'wait:1500', 'mark:desk',
  'btn:Plan a flight or check status', 'wait:3500', 'click:957,373', 'wait:2800', 'btn:Direct from Earth', 'wait:2800'],
 # seed factories. The save is the moment before the fourth workshop is separated in the trial of docs/seed50.md (developed base, commands only).
 # Make it with a copy of tests/seed50-through.mjs that also saves the world just before its last connect(4).
 # Filmed: the set of twelve, separating it, an order and a production plan for the new workshop, the growth gauges.
 # Then days are let pass until the low polar Sun lights the yard (day 1,004), and the camera goes round the four workshops.
 's9': ['load:logs/promo/saves/through-before4.json', 'dkey:resume', 'wait:6000', 'subs:off',
  'dkey:production', 'wait:1500', 'sum:Seed factories', 'wait:1000', 'sum:Add a workshop', 'wait:800', 'into:.seedGuide', 'wait:1500', 'move:1180,700',
  'mark:set', 'wait:1700', 'into:details[data-section=connect]', 'wait:1900', 'mark:run', 'dkey:factory:connect:0', 'wait:4100',
  'mark:order', 'pick:#batch-195=bolt', 'wait:900', 'dkey:factory:once:195', 'wait:1900',
  'mark:plan', 'pick:#plan-recipe-195=mold', 'wait:600', 'fill:#plan-target-195=2', 'wait:600', 'dkey:productionPlan:add:195', 'wait:2600',
  'into:details[data-section=growth]', 'wait:300', 'sum:Seed factory growth', 'wait:300', 'into:details[data-section=growth]', 'wait:1200', 'move:700,520',
  'mark:gauges', 'wait:1000', 'move:1010,196', 'wait:1500', 'move:1190,196', 'wait:1300', 'move:560,386', 'wait:1500', 'move:560,480', 'wait:1700',
  'key:Escape', 'wait:800', 'dkey:speed:10000', "until:200000,document.body.innerText.includes('1,004d')", 'dkey:speed:1', 'wait:1000', 'cursor:off', 'key:h', 'wait:600',
  'mark:yard', 'cam:0,5.3,1.4,2.5,.2,9.2,46>.5,3,1.3,3.12,.42,16.5,46,5200'],
 # The still behind the thumbnails: `film.py film thumb` writes logs/promo/film/thumb-yard.png. From the save that take s9 starts from,
 # after the fourth workshop has been separated.
 'thumb': ['load:logs/promo/saves/through-factory4.json', 'dkey:resume', 'wait:1000', 'subs:off', 'cursor:off', 'dkey:speed:10000',
  "until:200000,document.body.innerText.includes('1,004d')", 'dkey:speed:1', 'key:h', 'wait:500', 'cam:-1,5,-.6,2.62,.36,17.5,46', 'still:yard'],
}
# section, take, mark, start (seconds after the mark), seconds on screen, speed of the clock, zoom[, name for the voice list]
# speed: how much faster than life the clip runs; every picture is filmed at its own time, so none is repeated or left out. Never below 1.
# zoom: 0 the whole view, 1 a slow push in, 2 the same blurred (behind a text card), 3 the middle of the view (a dialog) enlarged 1.2 times,
#       4 the same for a panel that hangs from the top of the view, 5 one such panel enlarged 1.5 times
CLIPS = [
 ('A', 's3', 'title', 0.1, 3.0, 1, 1),
 ('B', 's3', 'flight', 3.0, 5.6, 1, 0), ('B', 's3', 'flight', 8.7, 2.6, 1.05, 0), ('B', 's3', 'flight', 17.8, 1.5, 1.07, 0), ('B', 's3', 'flight', 40.6, 1.7, 1.06, 0),
 ('B', 's3', 'flight', 50.6, 1.6, 1.06, 0), ('B', 's3', 'flight', 63.0, 1.6, 1.06, 0), ('B', 's3', 'flight', 73.6, 1.6, 1, 0), ('B', 's3', 'flightend', -7.4, 6.9, 1, 0, 'touchdown'),
 ('C', 's3', 'surface', 0.5, 8.6, 1, 0), ('C', 's3', 'select', -1.0, 2.8, 1.14, 0, 'select'), ('C', 's3', 'dig', -0.1, 1.2, 1.1, 0), ('C', 's3', 'digging', 0.4, 2.0, 1.4, 0),
 ('C', 's3', 'unload', 0.0, 1.2, 1.1, 0), ('C', 's3', 'tipping', 1.0, 2.0, 1.5, 0),
 ('C', 's3', 'sieve', 0.5, 3.2, 1.62, 0, 'sieve'), ('C', 's3', 'build', 0.7, 5.2, 1.9, 0), ('C', 's3', 'sinter', 0.4, 4.0, 3, 0),
 ('I', 's5', 'hover', -0.9, 4.3, 1, 0), ('I', 's5', 'search', 0.0, 2.6, 1.69, 0), ('I', 's5', 'filter', 0.5, 3.6, 1.85, 0),
 ('D', 's5', 'power', 1.4, 1.3, 1, 0), ('D', 's4', 'solar', 0.4, 2.1, 1, 0), ('D', 's5', 'logistics', 1.3, 1.4, 1, 0), ('D', 's4', 'rope', 0.4, 2.0, 1, 0),
 ('D', 's5', 'spaceport', 1.5, 1.1, 1, 0), ('D', 's4', 'driver', 0.4, 1.6, 1, 0), ('D', 's4', 'round', 0.4, 4.4, 1, 0),
 ('S', 's9', 'set', 0.2, 3.4, 1, 5), ('S', 's9', 'run', 0.0, 3.6, 1.25, 5), ('S', 's9', 'order', 0.2, 2.6, 1.23, 5), ('S', 's9', 'plan', 0.2, 3.0, 1.53, 5),
 ('S', 's9', 'yard', 0.5, 4.0, 1, 0), ('S', 's9', 'gauges', 0.2, 5.8, 1.1, 5),
 ('E', 's8', 'desk', 1.7, 4.0, 1, 0), ('E', 's6', 'body', 0.6, 4.2, 1.71, 0), ('E', 's6', 'close', 3.0, 2.6, 2.5, 0),
 ('F', 's3', 'grip', 0.35, 3.4, 1.1, 0), ('F', 's7', 'realism', 1.2, 2.8, 1.9, 0), ('F', 's7', 'details', 0.9, 6.6, 1, 0),
 ('G', 's7', 'winter', 0.1, 1.3, 1, 3), ('G', 's7', 'night', 1.2, 1.7, 1.25, 3), ('G', 's7', 'atlas', 1.2, 2.0, 1.1, 3), ('G', 's7', 'storage', 1.2, 4.0, 1, 3),
 ('H', 's3', 'title', 3.2, 7.0, 1, 2),
]
