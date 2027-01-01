"""Run against npm run dev with Playwright. Set CHROMIUM_EXECUTABLE for system Chromium."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright, expect

output = Path(os.environ.get('POWER_SCREENSHOTS', '../showroom'))
output.mkdir(exist_ok=True, parents=True)
base = os.environ.get('POWER_BASE', 'http://localhost:3000/').rstrip('/')
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),
                                 args=['--enable-unsafe-swiftshader'])
    errors = []
    for width in (1440, 390):
        page = browser.new_page(viewport={'width': width, 'height': 920})
        page.set_default_timeout(90000)
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
        page.on('response', lambda r: errors.append(r.url) if r.status >= 400 else None)
        # Count default framebuffer clears during a separate interval without screenshots.
        page.add_init_script("""window.samples = [];
          const proto = WebGL2RenderingContext.prototype;
          const clear = proto.clear;
          proto.clear = function(...args) {
            if (this.canvas.isConnected && !this.getParameter(this.FRAMEBUFFER_BINDING))
              samples.push(performance.now());
            return clear.apply(this,args);
          };""")
        page.goto(base + '/power-garage.html')
        spin = page.locator('[data-spin]')
        canvas = page.locator('.garage-viewer-canvas')
        expect(spin).to_be_visible(timeout=90000)
        assert canvas.evaluate('c=>c.getContext("webgl2")?.getContextAttributes().alpha')
        assert page.locator('[data-viewer-poster]').is_hidden()
        def capture(name):
            page.screenshot(path=output / f'{width}{name}.png')
        page.wait_for_timeout(3800)
        page.evaluate('samples.length=0')
        for _ in range(160):
            if page.evaluate('samples.length') >= 6:
                break
            page.wait_for_timeout(250)
        assert page.evaluate('samples.length') >= 6, errors
        samples, heap = page.evaluate('[samples,performance.memory.usedJSHeapSize]')
        print(width, 'FPS estimate', round(1000*(len(samples)-1)/(samples[-1]-samples[0]),2),
              'JS heap MiB', round(heap/1048576,1))
        spin.click()
        expect(spin).to_have_text('Retomar giro')
        page.wait_for_timeout(600)
        count = page.evaluate('samples.length')
        page.wait_for_timeout(600)
        assert count == page.evaluate('samples.length')
        capture('pause')
        box = canvas.bounding_box()
        x, y = box['x'] + box['width']/2, box['y'] + box['height']/2
        page.mouse.move(x,y)
        page.mouse.down()
        page.mouse.move(x+98, y+10, steps=3)
        page.mouse.up()
        assert page.evaluate('samples.length') > count
        capture('drag')
        spin.click()
        expect(spin).to_have_text('Pausar giro')
        page.wait_for_timeout(900)
        hood = page.locator('[data-viewer-hood]')
        hood.click()
        expect(hood).to_have_attribute('aria-expanded','true',timeout=90000)
        capture('hood')
        page.locator('[data-viewer-install]').click()
        expect(page.locator('[data-viewer-status]')).to_contain_text('concluída', timeout=90000)
        capture('battery')
        page.locator('[data-viewer-reset]').click()
        expect(spin).to_be_enabled(timeout=90000)
        expect(hood).to_have_attribute('aria-expanded','false')
        capture('reset')
        print(width, 'pause, drag, resume, hood, battery, reset OK',errors)
        page.close()
    assert not errors, errors
