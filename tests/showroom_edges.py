"""Check the composited WebGL perimeter with Playwright and Pillow against npm run dev."""
from pathlib import Path
import math
import os
from PIL import Image
from playwright.sync_api import sync_playwright

output = Path(os.getenv('POWER_SCREENSHOTS', '../qa2027/edges'))
output.mkdir(parents=True, exist_ok=True)
base = os.getenv('POWER_BASE', 'http://localhost:3000').rstrip('/')


def check_frame(canvas, name):
    path = output / f'{name}.png'
    canvas.screenshot(path=path, timeout=60000)
    with Image.open(path) as capture:
        image = capture.convert('RGB')
        w, h = image.size
        borders = [(0, 0, 1, h), (w-1, 0, w, h), (0, 0, w, 1), (0, h-1, w, h)]
        for box in borders:
            assert image.crop(box).getextrema() == ((5, 5),) * 3, (path, box)


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),
                                 args=['--enable-unsafe-swiftshader'])
    for width in (1440, 390, 768, 320, 1920):
        page = browser.new_page(viewport={'width': width, 'height': 940}, reduced_motion='reduce')
        page.goto(base + '/power-garage.html')
        page.click('[data-viewer-start]')
        canvas = page.locator('.garage-viewer-canvas')
        canvas.wait_for(timeout=60000)
        # Isolate the WebGL layer from the page's intentional studio gradient.
        page.screenshot(path=output / f'page-{width}.png')
        page.add_style_tag(content=".garage-grid:before {display:none!important}")
        check_frame(canvas, width)
        print(width, 'bordas pretas OK')
        assert canvas.evaluate('c=>c.getContext("webgl2").getContextAttributes().alpha')
        # Page screenshot includes a pixel beyond each boundary. Compare only
        # empty outer corners, excluding the controls.
        page.evaluate("document.body.style.backgroundColor='rgb(169, 42, 133)'")
        box = canvas.bounding_box()
        path = output / f'alpha-{width}.png'
        page.screenshot(path=path, full_page=True)
        with Image.open(path) as image:
            x,y = round(box['x']+page.evaluate('scrollX')), round(box['y']+page.evaluate('scrollY'))
            r,b = x+round(box['width']), y+round(box['height'])
            for u,v in [(x,y),(x,b),(r,y),(r,b)]:
                for dx,dy in [(-2,-2),(2,2),(-2,2),(2,-2)]:
                    if not 0 <= u+dx < image.width:
                        continue
                    pixel = image.getpixel((u+dx,v+dy))
                    assert max(abs(a-b) for a,b in zip(pixel,(169,42,133))) <= 3, (path,u,v,pixel)
        page.evaluate("document.body.style.backgroundColor=''")
        print(width, 'alpha OK')
        if width == 1440:
            for name, theta in [('front', 0), ('side', math.pi/2), ('rear', 2.45)]:
                box = canvas.bounding_box()
                x = box['x'] + box['width']/2
                y = box['y'] + box['height']/2
                # OrbitControls normalizes pointer deltas by the canvas height.
                delta = (math.atan2(.99, 1.21) - theta) * box['height'] / (2*math.pi*.68)
                page.mouse.move(x, y)
                page.mouse.down()
                page.mouse.move(x + delta, y)
                page.mouse.up()
                check_frame(canvas, name)
                page.click('[data-viewer-reset]')
            page.click('[data-viewer-hood]')
            check_frame(canvas, 'hood')
            page.click('[data-viewer-install]')
            canvas.screenshot(path=output / 'battery.png')
            page.click('[data-viewer-reset]')
            page.set_viewport_size({'width':844, 'height':390})
            page.wait_for_timeout(500)
            check_frame(canvas, 'landscape')
        page.close()
