# What the player does. One function for each scene, each from a button on the
# title screen. roll() and cut() mark the stretches that are filmed. Nothing
# here changes the game's state: every step is a click, a drag, a turn of the
# wheel or a key.
STATE = "lab.w.rovers[0]"


def first(f):
    """The first flight, the first soil, the first part, the first long drive."""
    land(f); dig(f); build(f); drive(f)


def land(f):
    # Title. The player reads the menu, thinks about it, and presses launch.
    f.mouse = (980, 700); f.p.mouse.move(980, 700); f.run(300)
    f.roll('title'); f.idle(1500); f.travel(330, 560, 40); f.idle(1100); f.point('key=planFlight'); f.idle(900); f.click('key=liftoff')
    f.run(60); f.travel(1180, 640, 80); f.idle(17500); f.cut()
    # The ascent, a look back at the stage, the way to the Moon
    f.run(17000); f.roll('ascent'); f.idle(9000); f.cut()
    f.run(12000); f.roll('cruise'); f.idle(8000); f.cut()
    f.until("[...document.querySelectorAll('button')].some(b=>b.offsetParent&&/Skip|スキップ/.test(b.innerText))&&lab.u.flight&&/descent|land|terminal|brak/i.test(lab.u.flight.phase||'')", 90000, what='descent')
    f.roll('descent')
    f.until("document.querySelector('[data-key=\"machine:rover0\"]')?.offsetParent||[...document.querySelectorAll('button')].some(b=>b.offsetParent&&/Take control|操作を始める/.test(b.innerText))", 60000, what='touchdown')
    f.idle(1700)
    b = f.p.locator('button:visible').filter(has_text='操作を始める' if f.lang == 'ja' else 'Take control')
    if b.count(): x, y, s = f.spot(b.first); f.tap(x, y, size=s)


def dig(f):
    # First look around
    f.idle(1800); f.turn(160, -24, 1300, (1000, 640)); f.idle(900); f.turn(105, -18, 900, (980, 600)); f.idle(900)
    f.wheel(-520, (930, 470)); f.idle(1500); f.click('key=hideMouse'); f.idle(700)
    # First dig
    f.click('key=machine:rover0'); f.idle(1500); f.tapGround(-1.3, -6.5); f.idle(2400)
    f.travel(1240, 560); f.wheel(-260); f.idle(1800); f.turn(-150, 8, 1100, (1180, 420)); f.idle(2600); f.turn(-120, 26, 1200, (1200, 400))
    f.until(STATE + '.load>=199', 30000, True, 'full'); f.idle(1700)
    # What now? Ask, and take the soil to the hopper.
    f.key('y'); f.idle(3600); f.click('key=ask:how'); f.idle(4200); f.click('key=machine:hopper', 'right'); f.idle(1300)
    f.wheel(320, (700, 420)); f.idle(1200); f.turn(170, -30, 1300, (900, 560)); f.until('lab.w.raw>20', 60000, True, 'tipping'); f.idle(600); f.wheel(-420, (690, 420)); f.idle(1500)
    f.until('lab.w.raw>198&&!lab.w.rovers[0].tipping', 40000, True, 'unloaded'); f.idle(1400)
    # Next: the sieve
    f.key('y'); f.idle(3200); f.click('key=ask:where'); f.idle(1700); f.click('key=machine:sieve'); f.idle(1500); f.click('key=supplySwitch:sieve'); f.idle(1800)
    f.click('key=speed:100'); f.idle(1200); f.travel(900, 560); f.until('lab.w.feed>=31', 40000, True, 'feed'); f.click('key=speed:1'); f.idle(700); f.cut()


def build(f):
    # First part of the base. The first place does not work, the second does.
    f.key('Home'); f.run(1200); f.roll('build'); f.idle(500); f.key('q'); f.idle(1700); f.travel(1010, 610); f.idle(1700); f.travel(1075, 330); f.idle(1200); f.travel(1118, 436, 14); f.idle(1500)
    f.press(); f.idle(1500); f.key('Escape'); f.idle(500); f.click('key=speed:100'); f.idle(900); f.wheel(-900, (1060, 400)); f.turn(-200, -40, 1500, (900, 560)); f.idle(2500)
    f.click('key=speed:1000'); f.travel(980, 610); f.until("lab.w.jobs.length&&lab.w.jobs[0].p>=.9||!lab.w.jobs.length", 60000, what='nearly fired'); f.click('key=speed:100'); f.travel(1000, 640)
    f.until("lab.w.jobs.length&&lab.w.jobs[0].p>=1||!lab.w.jobs.length", 60000, what='fired'); f.click('key=speed:10'); f.travel(1010, 650)
    f.until('!lab.w.jobs.length', 60000, True, 'joined'); f.idle(1200); f.click('key=speed:1'); f.idle(1500); f.cut()


def drive(f):
    """Out for a drive, first by hand, then on the map and through the rover's own camera."""
    f.key('Home'); f.run(1200); f.roll('drive'); f.idle(500); f.click('key=m:drive'); f.idle(1200); f.turn(50, -56, 1300, (900, 520)); f.idle(400)
    f.hold(['w'], 3000); f.hold(['w', 'd'], 900); f.hold(['w'], 2600)
    # Looks round to see where it is going, without letting go of the key
    f.p.keyboard.down('w'); f.turn(-240, -4, 1300, (1050, 500)); f.turn(-225, 0, 1200, (1040, 510)); f.run(2600); f.p.keyboard.up('w'); f.hold(['w', 'a'], 500); f.hold(['w'], 3000); f.idle(900)
    # Too far to drive by hand: the map
    f.key('m'); f.idle(1700); f.travel(890, 560); f.idle(1100); f.tap(772, 640); f.idle(2600); f.click('key=menuOrder:move'); f.idle(1300); f.key('m'); f.idle(1800); f.click('key=speed:10'); f.idle(3500)
    f.key('v'); f.idle(1000); f.click('key=look:0'); f.idle(500); f.key('h'); f.idle(7000); f.key('h'); f.idle(300); f.click('key=speed:100'); f.travel(800, 560); f.key('h')
    f.until(STATE + '.goal==null&&Math.abs(' + STATE + '.v)<.05', 40000, True, 'arrived'); f.idle(600); f.key('h'); f.click('key=speed:1'); f.travel(820, 560); f.key('h'); f.idle(900); f.pan(-300, 10, 3200, (960, 480)); f.idle(3500); f.cut()


def start(f, key):
    """Off camera: takes one of the starting points on the title screen and lets the page settle."""
    f.click('key=startBase:' + key); f.until('window.lab&&lab.w&&lab.w.t>86400*100', 60000, what='world'); f.run(1500); f.mouse = (900, 600); f.p.mouse.move(900, 600); f.run(300)


def ryugu(f):
    """An asteroid where digging pushes the robot off the ground."""
    ja = f.lang == 'ja'; body = (622, 460)
    start(f, 'direct'); f.roll('ryugu'); f.idle(1500); f.point('key=ryView:ryuguMap'); f.idle(500); f.click('key=ryView:ryuguBody'); f.idle(1500)
    f.turn(-230, 40, 1900, (760, 430)); f.idle(900); f.wheel(-300, (640, 440)); f.idle(1200)
    f.click('key=ryView:ryugu'); f.idle(1700); f.turn(-95, 14, 1300, (700, 560)); f.idle(1500); f.click('key=pause'); f.idle(700)
    # The obvious plan: go down, dig, close the bag. The forecast says what the gravity here does to that.
    f.click('key=ryAdd:touch'); f.idle(700); f.click('key=ryAdd:mine'); f.idle(500); f.click('key=ryAdd:seal'); f.idle(900); f.click('key=ryPlan'); f.idle(1500); f.point('text=' + ('反動で浮上' if ja else 'Lifted by recoil')); f.idle(2600)
    f.click('key=ryRemove:2'); f.idle(350); f.click('key=ryRemove:1'); f.idle(900)
    # Take hold of a rock first
    f.click('css=[data-key^="ryAdd:grip"]'); f.idle(700); f.click('key=ryAdd:mine'); f.idle(450); f.click('key=ryAdd:seal'); f.idle(400); f.click('key=ryAdd:heat'); f.idle(700); f.click('key=ryPlan'); f.idle(2200)
    f.click('key=rySend'); f.idle(1500); f.click('key=speed:100'); f.travel(700, 600); f.idle(3600); f.turn(-90, 6, 1500, (760, 560)); f.idle(3800); f.turn(100, -12, 1700, (640, 570))
    f.until('lab.w.t%86400>2050', 60000, True, 'at the rock'); f.click('key=ryView:ryugu'); f.idle(1500); f.wheel(-210, body); f.idle(2500); f.wheel(-190, body); f.idle(4500); f.turn(-70, -10, 1500, (760, 640))
    f.until('lab.w.t%86400>3240', 60000, True, 'bag closed'); f.idle(500); f.wheel(330, body); f.click('key=speed:1000'); f.idle(4500); f.cut()
    f.until('lab.w.t%86400>26500', 60000, what='heated'); f.click('key=speed:1'); f.click('key=ryView:ryugu'); f.run(1200); f.roll('sample'); f.idle(1500); f.click('key=ryLog'); f.idle(2600); f.click('key=ryView:ryuguBody'); f.idle(1200); f.turn(170, -20, 1800, (640, 420)); f.idle(1800); f.cut()


def base(f):
    """A base four years on, just before the Sun goes down: store heat for the night, then test the mass driver."""
    ja = f.lang == 'ja'
    start(f, 'ready'); f.roll('base'); f.idle(1300); f.click('key=pause'); f.idle(900); f.turn(-260, -60, 2000, (1000, 560)); f.idle(1400); f.wheel(-520, (960, 470), 900); f.idle(900)
    f.turn(-120, 10, 1600, (980, 520)); f.idle(1500); f.click('key=power'); f.idle(3400); f.key('Escape'); f.idle(500)
    # A heat block for the night. It needs a frame that is still empty.
    f.key('Home'); f.idle(1100); f.key('q'); f.idle(900); f.point('key=slot:5'); f.idle(500); f.key('6'); f.idle(600); f.travel(1100, 420); f.idle(1100); f.travel(1365, 480); f.idle(900); f.travel(1300, 430, 14); f.idle(1500); f.press(); f.idle(1300)
    f.key('Escape'); f.idle(500); f.click('key=speed:1000'); f.wheel(-620, (1290, 430), 800); f.turn(130, -20, 1500, (900, 600)); f.idle(1500); f.click('key=speed:10000')
    f.until("!lab.w.jobs[0]||lab.w.jobs[0].p>.6", 40000, what='half fired'); f.click('key=speed:1000'); f.travel(1000, 640); f.until("!lab.w.jobs[0]||lab.w.jobs[0].p>.985", 40000, what='nearly fired'); f.click('key=speed:100')
    f.until("!lab.w.jobs[0]||lab.w.jobs[0].p>=1", 40000, what='fired'); f.click('key=speed:10'); f.travel(1010, 640); f.until('!lab.w.jobs.length', 60000, True, 'in place'); f.idle(900); f.click('key=speed:1'); f.idle(1500); f.cut()
    # The 700 m track, first with a cargo that comes back
    f.key('Home'); f.run(1200); f.roll('driver'); f.idle(500); f.key('c'); f.idle(900); f.click('key=category:spaceport'); f.idle(900); f.click('key=driver'); f.idle(1200); f.click('key=watchDriver'); f.idle(1800); f.turn(-60, -8, 1300, (760, 560)); f.idle(1300)
    f.click('key=driver'); f.idle(900); f.click('text=' + ('荷・行き先・加速度' if ja else 'Cargo, destination and acceleration')); f.idle(900); f.pick('#modal select[name=target]', 'test'); f.idle(700); f.fill('#modal input[name=speed]', 120); f.idle(700); f.click('key=shot:fire'); f.idle(900)
    shot = 'lab.w.driver.shot'; f.wheel(-420, (840, 430)); f.turn(120, -46, 1500, (700, 560)); f.click('key=speed:100'); f.until(f"!{shot}||{shot}.phase!=='load'||{shot}.elapsed>90", 20000, what='loading'); f.click('key=speed:10'); f.travel(1050, 600)
    f.until(f"!{shot}||{shot}.phase!=='load'", 20000, what='charging'); f.idle(500); f.click('key=speed:1'); f.travel(1000, 640); f.until(f"!{shot}||!/load|charge/.test({shot}.phase)", 40000, True, 'fired'); f.idle(5200); f.click('key=speed:10'); f.until('!' + shot, 60000, True, 'back'); f.idle(1500); f.click('key=speed:1'); f.idle(1300); f.cut()


def night(f):
    """The long night: lights on, a drive by headlights, and the Earth over the landing field."""
    start(f, 'advanced'); f.click('key=pause'); f.run(1500); f.roll('night'); f.idle(1700); f.turn(-90, 18, 1500, (980, 540)); f.idle(900)
    f.key('v'); f.idle(1300); f.click('key=lamp:all:0:true'); f.idle(900); f.key('Escape'); f.idle(1300); f.turn(-130, -44, 2000, (1000, 560)); f.idle(2200)
    f.key('Home'); f.idle(900); f.click('key=m:drive'); f.idle(1500); f.turn(40, -40, 1300, (960, 560)); f.idle(500); f.hold(['s'], 2500); f.idle(1500); f.turn(-60, -14, 1700, (980, 540)); f.idle(1600); f.cut()
    f.roll('earth'); f.idle(300); f.key('v'); f.idle(900); f.click('key=look:earth'); f.idle(500); f.key('h'); f.idle(3600); f.wheel(-420, (850, 460), 1800); f.idle(4200); f.wheel(900, (850, 460), 2600); f.idle(1200); f.pan(70, -200, 3800, (760, 560)); f.idle(6500); f.cut()


def seed(f):
    """Day 916: a second workshop made of machines the first one built."""
    start(f, 'workshop'); f.roll('seed'); f.idle(1200); f.click('key=pause'); f.idle(5200); f.turn(-110, -26, 1700, (1000, 560)); f.idle(1500); f.click('key=seedWhere:split'); f.idle(2600)
    f.travel(1000, 260); f.idle(1200); f.click('key=factory:connect:0'); f.idle(2400); f.click('key=factory:once:166'); f.idle(1500); f.click('key=factory:once:0'); f.idle(1700)
    f.click('key=jump:cell:166'); f.idle(1500); f.click('key=speed:10'); f.turn(-90, -20, 1500, (560, 520)); f.idle(1800); f.wheel(280, (700, 480)); f.turn(-120, 6, 1600, (640, 480)); f.idle(1800); f.click('key=speed:100'); f.idle(5200)
    f.key('Escape'); f.idle(700); f.click('key=seedWhere:grow'); f.idle(4200); f.key('Escape'); f.idle(700); f.click('key=speed:1'); f.idle(900); f.cut()
