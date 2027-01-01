"""Check the composited WebGL perimeter with Playwright and Pillow against npm run dev."""
from pathlib import Path
import math
import os
from PIL import Image
from playwright.sync_api import sync_playwright

output = Path(os.getenv('POWER_SCREENSHOTS', '../emerald'))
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
    for width in (1440, 390, 768):
        page = browser.new_page(viewport={'width': width, 'height': 940}, reduced_motion='reduce')
        page.goto(base + '/power-garage.html')
        page.click('[data-viewer-start]')
        canvas = page.locator('.garage-viewer-canvas')
        canvas.wait_for(timeout=60000)
        check_frame(canvas, width)
        if width == 1440:
            for name, theta in [('front', 0), ('side', math.pi/2)]:
                box = canvas.bounding_box()
                x = box['x'] + box['width']/2
                y = box['y'] + box['height']/2
                # OrbitControls normalizes pointer deltas by the canvas height.
                delta = (math.atan2(1.18, 1.06) - theta) * box['height'] / (2*math.pi*.68)
                page.mouse.move(x, y)
                page.mouse.down()
                page.mouse.move(x + delta, y)
                page.mouse.up()
                check_frame(canvas, name)
                page.click('[data-viewer-reset]')
            page.click('[data-viewer-hood]')
            check_frame(canvas, 'hood')
        page.close()
