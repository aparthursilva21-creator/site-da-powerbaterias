"""Run against npm run dev with Playwright. Set CHROMIUM_EXECUTABLE for system Chromium."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright, expect

output = Path(os.environ.get('POWER_SCREENSHOTS', '../qa2027/motion'))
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
            // Trigger pause inside the reveal even when software rendering
            // stalls Playwright's click stability checks for several seconds.
            if (samples.length===3 && !window.pauseSent) {
              window.pauseSent=true;
              queueMicrotask(()=>document.querySelector('[data-spin]').click());
            }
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
        viewer = page.locator('[data-viewer]')
        def state(name):
            expect(viewer).to_have_attribute('data-state', name, timeout=60000)
        def still():
            page.wait_for_timeout(350)
            count = page.evaluate('samples.length')
            page.wait_for_timeout(700)
            assert count == page.evaluate('samples.length')
        state('PAUSED')
        still()
        capture('pause')
        spin.click()
        state('REVEAL')
        state('SHOWROOM_IDLE')
        still()
        capture('idle')
        samples, heap = page.evaluate('[samples,performance.memory.usedJSHeapSize]')
        assert len(samples) >= 6, errors
        print(width, 'frames including pause', len(samples), 'heap MiB', round(heap/1048576,1))
        page.click('[data-explore]')
        state('MANUAL_INSPECT')
        spin.click()
        state('REVEAL')
        count = page.evaluate('samples.length')
        box = canvas.bounding_box()
        x, y = box['x'] + box['width']/2, box['y'] + box['height']/2
        page.mouse.move(x,y)
        page.mouse.down()
        page.mouse.move(x+98, y+10, steps=3)
        page.mouse.up()
        assert page.evaluate('samples.length') > count
        capture('drag')
        state('MANUAL_INSPECT')
        still()
        canvas.press('ArrowLeft')
        still()
        hood = page.locator('[data-viewer-hood]')
        assert hood.evaluate('''b=>{b.click(); const first=b.closest('[data-viewer]').dataset.state;
          b.click(); b.click(); return first}''') == 'HOOD_APPROACH'
        state('ENGINE_OVERVIEW')
        expect(hood).to_have_attribute('aria-expanded','true',timeout=90000)
        capture('hood')
        page.locator('[data-viewer-install]').click()
        expect(page.locator('[data-viewer-status]')).to_contain_text('concluída', timeout=90000)
        state('BATTERY_INSPECT')
        capture('battery')
        page.click('[data-viewer-install]')
        state('ENGINE_OVERVIEW')
        page.locator('[data-viewer-reset]').click()
        expect(spin).to_be_enabled(timeout=90000)
        expect(hood).to_have_attribute('aria-expanded','false')
        state('SHOWROOM_IDLE')
        still()
        capture('reset')
        spin.click()
        state('REVEAL')
        page.emulate_media(reduced_motion='reduce')
        state('SHOWROOM_IDLE')
        still()
        assert page.locator('.garage-viewer-canvas').count() == 1
        print(width, 'pause, drag, resume, hood, battery, reset OK',errors)
        page.close()
    assert not errors, errors
