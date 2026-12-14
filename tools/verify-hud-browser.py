#!/usr/bin/env python3
"""Optional local HUD smoke test. Requires built HUD, Playwright and Chromium."""
import json
import math
import os
import shutil
import socket
import subprocess
import time
import urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]


def verify(base, chromium):
    def request(path, body=None, token=None):
        headers = {'Content-Type': 'application/json'}
        if token:
            headers['Authorization'] = 'Bearer ' + token
        req = urllib.request.Request(base + path, data=None if body is None else json.dumps(body).encode(), headers=headers)
        with urllib.request.urlopen(req, timeout=3) as response:
            return json.load(response)

    a = request('/api/create', {'name': 'Host'})
    b = request('/api/join', {'name': 'Guest', 'code': a['state']['code']})
    for p in (a, b):
        request('/api/command', {'type': 'READY', 'value': True}, p['token'])
    start = request('/api/lab/command', {'type': 'LAB_START', 'generation': 0, 'suite': 'QUICK'}, a['token'])
    g = start['generation']

    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=chromium, headless=True, args=['--no-sandbox'])
        contexts, errors = [], []
        def open_hud(player, width, height):
            context = browser.new_context(viewport={'width': width, 'height': height}, is_mobile=True, has_touch=True)
            contexts.append(context)
            context.add_init_script('sessionStorage.setItem("ssng-session", ' + json.dumps(player['token']) + ')')
            page = context.new_page()
            page.on('pageerror', lambda error: errors.append(str(error)))
            page.goto(base + '/lab', wait_until='domcontentloaded')
            expect(page.locator('#mobile-hud-open')).to_be_enabled(timeout=8000)
            page.locator('#mobile-hud-open').click()
            expect(page.locator('.sg-client')).to_be_visible(timeout=10000)
            expect(page.locator('.sg-scene-placeholder')).to_be_visible()
            assert page.locator('.sg-stage canvas').count() == 0
            assert page.evaluate('innerWidth >= innerHeight && matchMedia("(orientation: landscape)").matches')
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth + 1')
            assert page.evaluate('document.querySelector(".sg-root").scrollWidth <= innerWidth + 1')
            assert page.evaluate('Math.abs(document.querySelector(".sg-root").getBoundingClientRect().height - innerHeight) <= 2')
            assert page.evaluate('getComputedStyle(document.querySelector(".sg-joystick")).touchAction === "none"')
            joystick = page.locator('.sg-joystick').bounding_box()
            knob = page.locator('.sg-knob').bounding_box()
            assert joystick['width'] >= 72 and joystick['height'] >= 72
            assert knob['width'] >= 44 and knob['height'] >= 44
            assert page.evaluate('parseFloat(getComputedStyle(document.querySelector(".sg-client")).paddingTop) >= 4')
            targets = page.locator('.sg-client button:visible')
            for index in range(targets.count()):
                box = targets.nth(index).bounding_box()
                if box and box['width'] > 0 and box['height'] > 0:
                    assert box['height'] >= 44, f"touch target below 44px: {box}"
            return page

        def communication(page):
            page.locator('.sg-top').get_by_role('button', name='交流', exact=True).click()
            dialog = page.get_by_role('dialog', name='语音、文字与私人笔记')
            expect(dialog).to_be_visible()
            assert page.locator('.sg-content').evaluate('(el) => el.inert')
            return dialog

        def pos(player):
            state = request('/api/lab/state', token=player['token'])
            assert state['generation'] == g
            return state['state']['spatial']['self']['position']

        def distance(x, y):
            return math.hypot(x['x'] - y['x'], x['z'] - y['z'])

        try:
            host = open_hud(a, 844, 390)
            guest = open_hud(b, 640, 360)
            d = communication(host)
            d.get_by_label('笔记对象').select_option(b['state']['self']['id'])
            d.get_by_label('私人笔记', exact=True).fill('hud-private-note')
            d.get_by_role('button', name='保存', exact=True).click()
            expect(d.get_by_text('Guest：hud-private-note', exact=True)).to_be_visible()
            d.get_by_role('button', name='返回对局').click()
            expect(d).to_have_count(0)
            other = communication(guest)
            expect(other.get_by_text('Guest：hud-private-note', exact=True)).to_have_count(0)
            other.get_by_role('button', name='返回对局').click()
            print('PASS two landscape HUDs, no substitute map, private notes, overlay controls', flush=True)

            before = pos(b)
            box = guest.locator('.sg-joystick').bounding_box()
            x, y = box['x'] + box['width'] / 2, box['y'] + box['height'] / 2
            guest.mouse.move(x, y)
            guest.mouse.down()
            guest.mouse.move(x + box['width'] * .35, y, steps=3)
            guest.wait_for_timeout(450)
            guest.mouse.up()
            guest.wait_for_timeout(350)
            stopped = pos(b)
            assert distance(before, stopped) > .05, 'joystick did not move the authoritative seat'
            guest.wait_for_timeout(450)
            assert distance(stopped, pos(b)) < .05, 'movement continued after pointer release'
            print('PASS movement and release through real browser pointer input', flush=True)

            host.locator('.sg-actions').get_by_role('button', name='紧急会议', exact=True).click()
            for page in (host, guest):
                expect(page.locator('.sg-modal').get_by_role('heading', name='会议', exact=True)).to_be_visible(timeout=5000)
                expect(page.locator('.sg-votes').get_by_role('button', name='弃权', exact=True)).to_be_enabled(timeout=10000)
            for page in (host, guest):
                page.locator('.sg-votes').get_by_role('button', name='弃权', exact=True).click()
            for page in (host, guest):
                expect(page.locator('.sg-modal')).to_have_count(0, timeout=5000)
            host.locator('.sg-top').get_by_role('button', name='返回', exact=True).click()
            host.locator('#reset').click()
            expect(guest.locator('#mobile-hud-root')).to_be_hidden(timeout=5000)
            expect(host.locator('#waiting')).to_be_visible()
            assert not errors, errors
            print('PASS meeting, vote, reset, no page errors', flush=True)
        finally:
            for context in contexts:
                context.close()
            browser.close()


def main():
    chromium = os.environ.get('CHROMIUM_PATH') or shutil.which('chromium') or shutil.which('google-chrome')
    if not chromium:
        raise RuntimeError('Set CHROMIUM_PATH to an installed Chromium executable')
    if not (ROOT / 'public/client-bundle.js').is_file():
        raise RuntimeError('Build HUD first: npm --prefix client3d run build:hud')
    with socket.socket() as sock:
        sock.bind(('127.0.0.1', 0))
        port = sock.getsockname()[1]
    base = f'http://127.0.0.1:{port}'
    env = {**os.environ, 'HOST': '127.0.0.1', 'PORT': str(port), 'NODE_ENV': 'development'}
    server = subprocess.Popen(['node', 'src/server.mjs', '--lab'], cwd=ROOT, env=env, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
    try:
        deadline = time.monotonic() + 5
        while True:
            try:
                with urllib.request.urlopen(base + '/api/health', timeout=.5) as response:
                    assert json.load(response)['ok']
                break
            except OSError:
                if server.poll() is not None or time.monotonic() >= deadline:
                    raise
                time.sleep(.05)
        verify(base, chromium)
    finally:
        server.terminate()
        try:
            server.wait(timeout=5)
        except subprocess.TimeoutExpired:
            server.kill()
            server.wait()
        server.stderr.close()


if __name__ == '__main__':
    main()
