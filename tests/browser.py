"""Plays Sky Hop in a real browser. Run from the game folder: python tests/browser.py [shots-folder]
Needs Playwright. Parts run side by side and take well under a minute."""
import os
import socket
import subprocess
import sys
import time
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHOTS = sys.argv[1] if len(sys.argv) > 1 else None
with socket.socket() as s:
    s.bind(('127.0.0.1', 0)); PORT = s.getsockname()[1]
URL = f'http://127.0.0.1:{PORT}/'
results = []


class Part:
    def __init__(self, name, **page):
        self.name, self.page_args = name, page or {'viewport': {'width': 1280, 'height': 720}}

    def __enter__(self):
        self.pw = sync_playwright().start()
        self.b = self.pw.chromium.launch(args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'])
        self.ctx = self.b.new_context(**self.page_args); self.p = self.ctx.new_page(); self.bad = []
        self.p.on('console', lambda m: self.bad.append(m.text) if m.type in ('error', 'warning') else None)
        self.p.on('pageerror', lambda e: self.bad.append(str(e)))
        self.p.on('request', lambda r: None if r.url.startswith((URL, 'data:', 'blob:')) else self.bad.append('outside request ' + r.url))
        self.p.on('response', lambda r: self.bad.append(f'{r.status} {r.url}') if r.status >= 400 else None)
        return self

    def __exit__(self, kind, err, _):
        if err: self.check('ran to the end', False, str(err)[:300])
        self.check('no console errors, no missing files, nothing from outside', not self.bad, self.bad[:3])
        self.b.close(); self.pw.stop(); return True

    def check(self, what, ok, info=''):
        results.append(bool(ok)); print(('PASS ' if ok else 'FAIL ') + f'[{self.name}] {what}' + (f'  {info}' if info != '' and not ok else ''), flush=True)

    def g(self, js): return self.p.evaluate('() => { const G = window.__SKY_HOP__, S = G.sim, P = S.p; return ' + js + ' }')
    def until(self, js, s=15): self.p.wait_for_function('() => { const G = window.__SKY_HOP__; if (!G || !G.sim) return false; const S = G.sim, P = S.p; return ' + js + ' }', timeout=s * 1000)
    def wait(self, s): self.p.wait_for_timeout(s * 1000)
    def shot(self, n): SHOTS and self.p.screenshot(path=f'{SHOTS}/{n}.png')
    def open(self): self.p.goto(URL); self.until("G.state === 'title'", 25)
    def bot(self, i): self.p.evaluate("async (i) => { const m = await import('./tests/bot.mjs'), l = await import('./js/levels.js'); __SKY_HOP__.autopilot = m.makeBot(l.LEVELS[i]); }", i)


def controls():
    with Part('controls') as t:
        k = t.p.keyboard; t.open(); t.shot('title')
        t.check('later routes start locked', t.p.locator('.route:disabled').count() == 2)
        t.p.click('.route.go'); t.until("G.state === 'playing' && P.ground"); t.wait(0.3)
        t.check('Pippa stands and breathes', t.g('G.hero.name') == 'Idle', t.g('G.hero.name')); t.check('two parcels on her head', t.g('G.hero.parcels.length') == 2)
        z = t.g('P.z'); k.down('KeyW'); t.wait(0.35); t.check('W runs forward with a run animation', t.g('P.z') < z - 1 and t.g('G.hero.name') == 'Run', t.g('[P.z, G.hero.name]')); k.up('KeyW'); t.wait(0.35)
        t.check('she stops when you let go', t.g('Math.hypot(P.vx, P.vz)') < 0.1)
        z = t.g('P.z'); k.down('ArrowDown'); t.wait(0.3); k.up('ArrowDown'); t.check('arrow keys work too', t.g('P.z') > z + 0.8); t.wait(0.2)

        def jump(hold):
            k.down('Space'); t.wait(hold); name = t.g('G.hero.name'); k.up('Space'); top = 0; t0 = time.time()
            while time.time() - t0 < 3:
                y, g = t.g('[P.y, !!P.ground]'); top = max(top, y)
                if g: break
            return top, name
        low, name = jump(0.05); t.check('jump leaves the ground and lands', low > 0.4 and t.g('!!P.ground'), low); t.wait(0.4)
        high, name = jump(0.33); t.check('holding jump goes higher', high > low + 0.5, [low, high]); t.check('jump animation plays', name == 'Jump', name); t.wait(0.5)
        k.down('Space'); t.wait(0.85); a = t.g('[P.gliding, G.hero.name, P.vy]'); t.check('holding on turns into a glide', a[0] and a[1] == 'Glide' and -2.6 < a[2] < 0, a); t.shot('glide'); k.up('Space'); t.until('P.ground', 4); t.wait(0.2)
        k.down('Space'); t.wait(2.6); t.check('holding jump does not bounce again', t.g('!!P.ground')); k.up('Space')
        k.press('KeyP'); c = t.g('S.clock'); t.wait(0.4); t.check('P pauses and stops the clock', t.g('G.state') == 'paused' and t.g('S.clock') == c); k.press('Escape'); t.check('Escape goes on', t.g('G.state') == 'playing')
        k.press('KeyM'); t.check('M turns sound off', t.g('G.save.muted')); k.press('KeyM')
        x = t.g('G.camera.position.x'); t.p.mouse.move(700, 400); t.p.mouse.down(); t.p.mouse.move(560, 400, steps=4); t.p.mouse.up(); t.wait(0.5); t.check('dragging looks around', abs(t.g('G.camera.position.x') - x) > 1)
        k.press('KeyR'); t.until("G.state === 'playing' && P.ground && S.clock < 1"); k.down('KeyA'); t.until('S.falls === 1', 8); k.up('KeyA'); t.wait(0.4); t.check('falling puts you back safely', t.g('!!P.ground && Math.abs(P.y) < 0.1')); t.check('and restart works', t.g('S.clock') > 0)
        t.g("(S.check = S.byId.ledge, S.respawn(true), 1)"); t.wait(0.2); t.p.evaluate("() => dispatchEvent(new Event('blur'))"); t.check('switching windows pauses', t.g('G.state') == 'paused')


def route(i, moments=()):
    def run():
        with Part(f'route {i + 1}') as t:
            t.open(); t.p.evaluate('(i) => __SKY_HOP__.start(i)', i); t.until("G.state === 'playing'"); t.wait(0.7); t.shot(f'r{i + 1}_start'); t.bot(i); t0 = time.time()
            for n, m in enumerate(moments): t.wait(max(0.01, m - (time.time() - t0))); t.shot(f'r{i + 1}_{n}')
            t.until("G.state === 'finish' || G.state === 'results'", 45); t.wait(1.2); t.shot(f'r{i + 1}_deliver'); t.until("G.state === 'results'"); t.wait(1.2); t.shot(f'r{i + 1}_results')
            t.check('delivered both parcels', t.g('S.npcs.filter((n) => n.done).length') == 2); t.check('smooth (45+ pictures a second)', t.g('G.frames') / (time.time() - t0 + 2) > 45, round(t.g('G.frames') / (time.time() - t0 + 2)))
            crew = t.g('G.save.crew.length'); t.check('new couriers unlocked', crew > 1, crew); t.check('stamp card shows', t.p.locator('.stamp.on').count() >= 1)
            if i == 0:
                t.p.reload(); t.until("G.state === 'title'", 25); t.check('progress is saved', t.p.locator('.route:disabled').count() == 1)
                t.p.click('#couriers button:has-text("Gus")'); t.until("G.hero.who === 'gus'"); t.wait(0.4); t.shot('title_gus'); t.p.click('.route:has-text("Morning")'); t.until("G.state === 'playing' && P.ground"); t.wait(0.3)
                t.check('you can play as Gus', t.g('G.hero.who') == 'gus')
            if i == 2:
                t.p.click('[data-do=next]'); t.until("G.state === 'ending'"); t.wait(1.5); t.shot('end_0'); t.wait(9.5); t.shot('end_1'); t.p.wait_for_selector('#ending:not([hidden])', timeout=9000); t.wait(1); t.shot('end_2')
                t.check('the ending plays with the whole crew', t.g('G.save.end')); t.p.click('#ending [data-do=map]'); t.until("G.state === 'title'"); t.check('and leads back to the map', t.p.is_visible('#title'))
    return run


def phone():
    with Part('phone', viewport={'width': 390, 'height': 780}, has_touch=True, is_mobile=True, device_scale_factor=2) as t:
        t.open(); t.shot('phone_title'); t.p.tap('.route.go'); t.until("G.state === 'playing' && P.ground"); t.check('touch buttons show', t.p.is_visible('#jump-btn') and t.p.is_visible('#stick'))
        c = t.ctx.new_cdp_session(t.p); z = t.g('P.z'); pt = lambda x, y: [{'x': x, 'y': y, 'id': 1}]
        c.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': pt(90, 620)}); c.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': pt(90, 560)}); t.wait(0.4); t.shot('phone_play'); t.check('the stick runs', t.g('P.z') < z - 1, t.g('P.z')); c.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []}); t.wait(0.3)
        x, y = [t.p.locator('#jump-btn').bounding_box()[k] + 50 for k in ('x', 'y')]; c.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': pt(x, y)}); t.wait(0.2); t.check('the button jumps', t.g('P.y') > 0.5, t.g('P.y')); c.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})


server = subprocess.Popen([sys.executable, os.path.join(ROOT, 'play.py'), str(PORT), '--no-browser'], stdout=subprocess.DEVNULL)
try:
    for _ in range(40):
        try: urllib.request.urlopen(URL, timeout=1); break
        except OSError: time.sleep(0.25)
    with ThreadPoolExecutor(5) as pool:
        for f in [pool.submit(j) for j in (controls, route(0, (6.3, 10.6)), route(1, (7.7, 12.6)), route(2, (7, 17.5)), phone)]: f.result()
finally:
    server.terminate()
print(f'{sum(results)} passed, {len(results) - sum(results)} failed'); sys.exit(0 if all(results) else 1)
