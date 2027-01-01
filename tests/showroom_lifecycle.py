"""Exercise the static, reduced-motion, retry and WebGL context-loss paths."""
from playwright.sync_api import sync_playwright, expect
import os
url = os.getenv('POWER_BASE', 'http://localhost:3000').rstrip('/') + '/power-garage.html'

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),
                                 args=['--enable-unsafe-swiftshader'])
    page = browser.new_page(viewport={'width': 320, 'height': 820}, reduced_motion='reduce')
    page.set_default_timeout(90000)
    requests = []
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.on('request', lambda req: requests.append(req.url) if '.glb' in req.url else None)
    page.add_init_script("Object.defineProperty(window,'DecompressionStream',{value:undefined, configurable:true});delete window.DecompressionStream")
    page.goto(url)
    start = page.locator('[data-viewer-start]')
    expect(start).to_be_visible()
    assert not requests
    start.click()
    canvas = page.locator('.garage-viewer-canvas')
    canvas.wait_for()
    assert len(requests)==1 and requests[0].endswith('.glb'), requests
    for i in range(10):
        for command, target in [('hood','ENGINE_OVERVIEW'),('install','BATTERY_INSPECT'),('reset','SHOWROOM_IDLE')]:
            page.locator(f'[data-viewer-{command}]').evaluate('b=>b.click()')
            expect(page.locator('[data-viewer]')).to_have_attribute('data-state',target)
        assert canvas.count()==1
        page.request_gc()
        print(i+1, page.evaluate('performance.memory.usedJSHeapSize'), 'bytes JS')
    for i in range(10):
        canvas.evaluate("c=>c.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()")
        expect(start).to_be_visible(timeout=60000)
        expect(page.locator('#garage-consulta')).to_be_visible()
        assert canvas.count()==0
        start.click()
        canvas.wait_for()
        assert canvas.count()==1
        print('remount',i+1)
    assert not errors, errors
    page.close()
    p = browser.new_page()
    p.add_init_script("Object.defineProperty(navigator.connection,'saveData',{value:true})")
    p.goto(url)
    expect(p.locator('[data-viewer-start]')).to_be_visible()
    p.wait_for_timeout(800)
    assert p.locator('.garage-viewer-canvas').count()==0
    print('saveData OK')
