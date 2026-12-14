#!/usr/bin/env python3
"""Optional local browser smoke test. Requires Python Playwright and Chromium.
Does not install dependencies, use a public server, or render original assets.
"""
import json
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
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=chromium, headless=True, args=['--no-sandbox'])
        contexts = []
        errors = []
        def new_page(width, height, session=None):
            ctx = browser.new_context(viewport={'width': width, 'height': height}, is_mobile=True, has_touch=True)
            contexts.append(ctx)
            if session:
                ctx.add_init_script('sessionStorage.setItem("ssng-session", ' + json.dumps(session) + ')')
            page = ctx.new_page()
            page.on('pageerror', lambda error: errors.append(str(error)))
            page.goto(base, wait_until='domcontentloaded')
            return page
        def count(page, n):
            expect(page.locator('#count')).to_have_text(f'{n}/10 人', timeout=5000)
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        try:
            host = new_page(844, 390)
            host.locator('#nickname').fill('测试房主')
            host.locator('#create').click()
            count(host, 1)
            code = host.locator('#room-code').inner_text()
            guest = new_page(640, 360)
            guest.locator('#nickname').fill('测试好友')
            guest.locator('#code').fill(code)
            guest.locator('#join').click()
            count(guest, 2)
            count(host, 2)
            expect(host.locator('#start')).to_be_disabled()
            guest.locator('#preference').select_option('IMPOSTOR')
            expect(guest.locator('#preference')).to_have_value('IMPOSTOR')
            expect(host.locator('#preference')).to_have_value('ANY')
            guest.locator('#ready').click()
            expect(guest.locator('#ready')).to_have_text('取消准备')
            expect(host.locator('#players .seat').nth(1)).to_contain_text('已准备')
            guest.reload(wait_until='domcontentloaded')
            count(guest, 2)
            expect(guest.locator('#ready')).to_have_text('取消准备')
            expect(guest.locator('#preference')).to_have_value('IMPOSTOR')
            print('PASS create/join, readiness, private preference, refresh, two landscape viewports', flush=True)
            session = guest.evaluate('sessionStorage.getItem("ssng-session")')
            expect(guest.locator('#connection')).to_have_text('已连接')
            other = new_page(844, 390, session)
            count(other, 2)
            expect(guest.locator('#connection')).to_have_text('此会话已在其他页面打开', timeout=5000)
            expect(guest.locator('#ready')).to_be_disabled()
            expect(guest.locator('#preference')).to_be_disabled()
            expect(guest.locator('#leave')).to_be_disabled()
            expect(guest.locator('#lab-link')).to_be_hidden()
            requests = []
            guest.on('request', lambda request: requests.append(request.url) if '/api/' in request.url else None)
            # Covers both the old 1s polling and 2s reconnect timers.
            other.wait_for_timeout(2600)
            assert not requests, 'replaced page issued another API request'
            other.locator('#ready').click()
            expect(other.locator('#ready')).to_have_text('准备')
            expect(host.locator('#players .seat').nth(1)).to_contain_text('未准备')
            other.locator('#leave').click()
            count(host, 1)
            assert not errors, errors
            print('PASS replacement stops old page, replacement stays usable, leave, no page errors', flush=True)
        finally:
            for ctx in contexts:
                ctx.close()
            browser.close()

def main():
    chromium = os.environ.get('CHROMIUM_PATH') or shutil.which('chromium') or shutil.which('google-chrome')
    if not chromium:
        raise RuntimeError('Set CHROMIUM_PATH to an installed Chromium executable')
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
