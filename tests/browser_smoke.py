"""Testa o site estático em Chromium via Playwright, com ou sem servidor."""
import os
import re
import subprocess
import sys
from pathlib import Path
from urllib.parse import parse_qs, unquote, urljoin, urlsplit

from playwright.sync_api import expect, sync_playwright


OFFLINE_BASE = "https://power-test.invalid/site-da-powerbaterias/"
ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / "dist"
MIME = {
    ".html": "text/html; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".svg": "image/svg+xml",
    ".webp": "image/webp",
    ".jpg": "image/jpeg",
    ".woff2": "font/woff2",
    ".glb": "model/gltf-binary",
    ".mp4": "video/mp4",
    ".webm": "video/webm",
    ".txt": "text/plain; charset=utf-8",
}
VIDEO_EXTENSIONS = {".mp4", ".webm"}
WIDTHS = (320, 375, 390, 430, 768, 1024, 1440, 1920, 2560)
HERO_VIEWPORTS = (
    (1920, 1080, False), (1440, 900, False), (1366, 768, False),
    (768, 1024, True), (390, 844, True), (360, 800, True),
)
ROUTES = (
    "",
    "power-garage.html",
    "baterias.html",
    "produto.html",
    "power-sos.html",
    "servicos.html",
    "sobre.html",
    "conteudos.html",
    "artigo.html",
    "contato.html",
    "privacidade.html",
    "termos.html",
    "garantias.html",
    "cookies.html",
    "404.html",
)


def install_offline_fixture(context):
    origin = urlsplit(OFFLINE_BASE)

    def serve(route):
        url = urlsplit(route.request.url)
        if url.netloc != origin.netloc:
            route.abort()
            return
        # Preserve subdirectory semantics and the custom 404 when a path is absent.
        path = unquote(url.path).removeprefix(origin.path)
        target = (DIST / (path or "index.html")).resolve()
        status = 200
        if not target.is_relative_to(DIST) or not target.is_file():
            target = DIST / "404.html"
            status = 404
        if status == 200 and target.suffix in VIDEO_EXTENSIONS:
            range_header = route.request.headers.get("range", "")
            byte_range = re.fullmatch(r"bytes=(\d+)-(\d*)", range_header)
            if byte_range:
                length = target.stat().st_size
                start = int(byte_range[1])
                end = min(int(byte_range[2] or length - 1), length - 1)
                if start > end:
                    route.fulfill(status=416, headers={"Content-Range": f"bytes */{length}"})
                    return
                with target.open("rb") as file:
                    file.seek(start)
                    chunk = file.read(end - start + 1)
                route.fulfill(
                    status=206,
                    content_type=MIME[target.suffix],
                    headers={"Accept-Ranges": "bytes", "Content-Range": f"bytes {start}-{end}/{length}"},
                    body=chunk,
                )
                return
        route.fulfill(status=status, path=str(target), content_type=MIME.get(target.suffix))

    context.route("**/*", serve)


def test_responsive(page, base):
    for route in ROUTES:
        page.set_viewport_size({"width": WIDTHS[0], "height": 900})
        page.goto(urljoin(base, route), wait_until="networkidle")
        expect(page.locator("main h1")).to_be_visible()
        for width in WIDTHS:
            page.set_viewport_size({"width": width, "height": 900})
            overflow = page.evaluate(
                "() => document.documentElement.scrollWidth - document.documentElement.clientWidth"
            )
            assert overflow <= 1, f"{route or 'index.html'} tem overflow de {overflow}px a {width}px"


def test_without_javascript(browser, base, offline):
    context = browser.new_context(java_script_enabled=False, viewport={"width": 390, "height": 844})
    if offline:
        install_offline_fixture(context)
    page = context.new_page()
    page.goto(base)
    expect(page.locator("main h1")).to_be_visible()
    expect(page.get_by_role("link", name="Encontrar minha bateria")).to_be_visible()
    summary = page.locator("[data-menu]")
    summary.focus()
    page.keyboard.press("Enter")
    services = page.locator(".site-mobile-nav").get_by_role("link", name="Serviços")
    expect(services).to_be_visible()
    services.focus()
    page.keyboard.press("Enter")
    expect(page).to_have_url(re.compile(r"/servicos\.html$"))
    page.goto(urljoin(base, "power-garage.html"))
    expect(page.locator("[data-viewer-poster]")).to_be_visible()
    page.goto(urljoin(base, "baterias.html"))
    expect(page.locator(".brand-grid .catalog-item").first).to_be_visible()
    context.close()


def test_sos(context, page, base):
    def intercept(route):
        route.fulfill(status=200, content_type="text/plain", body="WhatsApp interceptado pelo teste")

    context.route("https://wa.me/**", intercept)
    context.set_geolocation({"latitude": -15.8732, "longitude": -48.0868})
    context.grant_permissions(["geolocation"])
    page.set_viewport_size({"width": 390, "height": 844})
    page.goto(urljoin(base, "power-sos.html"))
    expect(page.locator("iframe")).to_have_count(0)
    page.locator("#sos-name").fill("Pessoa Teste")
    page.locator("#sos-vehicle").fill("Veículo de QA")
    page.locator("#sos-year").fill("2020")
    page.locator("#sos-description").fill("Motor não dá partida & painel acende")
    page.locator("[data-locate]").click()
    expect(page.locator("[data-location-status]")).to_contain_text("Localização aproximada incluída")
    expect(page.locator("[data-remove-location]")).to_be_visible()
    page.locator("[data-remove-location]").click()
    expect(page.locator("[data-remove-location]")).to_be_hidden()

    submit = page.locator("[data-sos-form] button[type=submit]")
    with context.expect_page() as popup_info:
        submit.click()
    popup = popup_info.value
    popup.wait_for_load_state()
    payload = urlsplit(popup.url)
    assert payload.hostname == "wa.me" and payload.path == "/5561995191090", popup.url
    message = parse_qs(payload.query)["text"][0]
    assert "Veículo de QA" in message and "painel acende" in message, message
    assert "-15.873" not in message and "-48.087" not in message, message
    popup.close()

    page.evaluate("""() => {
        Object.defineProperty(navigator, 'geolocation', {
            configurable: true,
            value: { getCurrentPosition(_success, fail) { fail({ code: 1 }); } }
        });
    }""")
    page.locator("[data-locate]").click()
    expect(page.locator("[data-location-status]")).to_contain_text("Permissão de localização negada")
    expect(submit).to_be_enabled()


def test_on_demand_map(context, page, base):
    maps_url = re.compile(r"^https://(?:www\.google\.com/maps|maps\.google\.com/maps)")
    context.route(maps_url, lambda route: route.fulfill(status=200, body="Mapa interceptado"))
    page.goto(urljoin(base, "contato.html"))
    expect(page.locator("iframe")).to_have_count(0)
    page.locator("[data-load-map]").click()
    expect(page.locator("iframe")).to_have_count(1)
    expect(page.locator("iframe")).to_have_attribute("src", maps_url)
    page.locator("[data-load-map]").click()
    expect(page.locator("iframe")).to_have_count(0)



def test_not_found(context, base):
    page = context.new_page()
    path = urljoin(base, "rota-ausente/subpagina")
    response = page.goto(path)
    assert response.status == 404
    expect(page.locator("main h1")).to_have_text("Página não encontrada")
    page.keyboard.press("Tab")
    skip = page.get_by_role("link", name=re.compile(r"pular", re.I))
    expect(skip).to_be_focused()
    page.keyboard.press("Enter")
    expect(page).to_have_url(path + "#conteudo")
    page.get_by_role("link", name="Voltar ao início").click()
    expect(page).to_have_url(base)
    page.close()


def test_navigation(page, base):
    page.set_viewport_size({"width": 390, "height": 844})
    page.goto(base)
    page.keyboard.press("Tab")
    expect(page.get_by_role("link", name=re.compile(r"pular", re.I))).to_be_focused()
    menu = page.locator("[data-menu]")
    menu.focus()
    page.keyboard.press("Enter")
    expect(menu).to_have_attribute("aria-expanded", "true")
    page.keyboard.press("Escape")
    expect(menu).to_have_attribute("aria-expanded", "false")
    expect(menu).to_be_focused()
    menu.click()
    page.locator(".site-mobile-nav").get_by_role("link", name="Power Garage").click()
    expect(page).to_have_url(re.compile(r"/power-garage\.html$"))
    expect(page.locator("[data-menu]")).to_have_attribute("aria-expanded", "false")

    page.set_viewport_size({"width": 1440, "height": 900})
    expect(page.locator(".site-nav")).to_be_visible()
    expect(page.locator("[data-menu]")).to_be_hidden()


def is_video_url(url):
    return Path(urlsplit(url).path).suffix in VIDEO_EXTENSIONS


def hero_video_configured():
    mode = subprocess.check_output(
        ["node", "--input-type=module", "-e",
         "import { site } from './src/config.mjs'; console.log(Boolean(site.heroVideo?.webm || site.heroVideo?.mp4))"],
        cwd=ROOT,
        text=True,
    )
    return mode.strip() == "true"


def test_layered_hero(browser, base, offline, screenshots):
    posters = {}
    for width, height, touch in HERO_VIEWPORTS:
        context = browser.new_context(
            viewport={"width": width, "height": height},
            is_mobile=touch, has_touch=touch, reduced_motion="no-preference",
        )
        if offline:
            install_offline_fixture(context)
        page = context.new_page()
        unexpected_requests = []
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.on("console", lambda message: errors.append(message.text) if message.type == "error" else None)

        def check_request(request):
            suffix = Path(urlsplit(request.url).path).suffix
            if request.resource_type == "media" or suffix in VIDEO_EXTENSIONS | {".glb", ".gltf"}:
                unexpected_requests.append(request.url)

        page.on("request", check_request)
        page.goto(base, wait_until="networkidle")
        page.evaluate("document.fonts.ready")
        hero = page.locator(".hero")
        expect(hero.locator("video, canvas, [data-film-play], [data-film-replay]")).to_have_count(0)
        heading = hero.get_by_role(
            "heading", level=1, name=re.compile(r"^Seu carro\s+não pode parar\.$", re.I),
        )
        kicker = hero.get_by_text(re.compile(r"^Power Baterias · Samambaia Norte / DF$", re.I))
        intro = hero.get_by_text(
            "Baterias Heliar e Moura, instalação e testes. Consulte a aplicação para o seu veículo.", exact=True,
        )
        garage = hero.get_by_role("link", name="Encontrar minha bateria", exact=True)
        sos = hero.get_by_role("link", name="Meu carro não liga", exact=True)
        expect(garage).to_have_attribute("href", re.compile(r"(?:^|/)power-garage\.html$"))
        expect(sos).to_have_attribute("href", re.compile(r"(?:^|/)power-sos\.html$"))

        poster = hero.get_by_role("img", name=re.compile(r"^BMW preta"))
        expect(poster).to_have_js_property("complete", True)
        assert poster.evaluate("image => image.naturalWidth > 0"), f"{width}×{height}: o poster falhou."
        posters[width] = poster.evaluate("image => image.currentSrc")
        assert page.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth <= 1")
        assert not unexpected_requests, unexpected_requests

        boxes = []
        for element in (kicker, heading, intro, garage, sos):
            expect(element).to_be_visible()
            box = element.bounding_box()
            assert box and box["x"] >= 0 and box["x"] + box["width"] <= width + 1, box
            assert box["y"] >= 0 and box["y"] + box["height"] <= height + 1, box
            assert element.evaluate("element => element.scrollWidth <= element.clientWidth + 1")
            boxes.append(box)
        for index, first in enumerate(boxes):
            for second in boxes[index + 1:]:
                overlap_x = min(first["x"] + first["width"], second["x"] + second["width"]) - max(first["x"], second["x"])
                overlap_y = min(first["y"] + first["height"], second["y"] + second["height"]) - max(first["y"], second["y"])
                assert overlap_x <= 1 or overlap_y <= 1, f"{width}×{height}: texto ou botão sobreposto."
        if touch:
            assert all(box["width"] >= 44 and box["height"] >= 44 for box in boxes[-2:]), boxes[-2:]
        garage.click(trial=True)
        sos.click(trial=True)
        page.mouse.move(width - 2, 2)
        if screenshots:
            page.evaluate("scrollTo({top: 0, behavior: 'instant'})")
            page.screenshot(path=str(Path(screenshots) / f"power-gate1-{width}x{height}.png"))

        if width == 390:
            toggle = hero.locator(".scene-toggle")
            toggle.click()
            tracks = "document.querySelector('.exposure').getAnimations({subtree:true})"
            page.wait_for_function(f"{tracks}.length > 0 && {tracks}.every(a => a.playState === 'paused')")
            toggle.click()
            page.wait_for_function(f"{tracks}.every(a => a.playState === 'running')")
            page.emulate_media(reduced_motion="reduce")
            expect(toggle).to_be_hidden()
            assert page.evaluate(f"{tracks}.length") == 0
            garage.tap()
            expect(page).to_have_url(re.compile(r"/power-garage\.html$"))
            page.go_back()
            sos.tap()
            expect(page).to_have_url(re.compile(r"/power-sos\.html$"))
        if width == 1440:
            page.get_by_role("link", name=re.compile(r"pular para o conteúdo", re.I)).focus()
            for _ in range(20):
                page.keyboard.press("Tab")
                if garage.evaluate("element => document.activeElement === element"):
                    break
            expect(garage).to_be_focused()
            expect(garage).to_have_css("outline-style", "solid")
            page.keyboard.press("Enter")
            expect(page).to_have_url(re.compile(r"/power-garage\.html$"))
        assert not errors, errors
        context.close()
    assert posters[1920] != posters[390], "O desktop e o celular usaram a mesma imagem."


def wait_for_film(page):
    video = page.locator("#hero-film")
    expect(video).to_have_js_property("paused", False, timeout=20000)
    page.wait_for_function("""() => {
        const film = document.querySelector('#hero-film');
        return film.readyState >= 2 && film.videoWidth > 0 && film.currentTime > 0;
    }""")
    expect(video).to_have_class(re.compile(r"\bis-visible\b"))
    expect(video).to_have_js_property("muted", True)
    return video


def test_hero_playback(browser, base, offline, screenshots):
    context = browser.new_context(viewport={"width": 1440, "height": 900}, reduced_motion="no-preference")
    if offline:
        install_offline_fixture(context)
    page = context.new_page()
    page_errors = []
    console_errors = []
    bad_requests = []
    page.on("pageerror", lambda error: page_errors.append(str(error)))
    page.on("console", lambda message: console_errors.append(message.text) if message.type == "error" else None)
    page.on("response", lambda response: bad_requests.append(response.url) if response.status >= 400 else None)
    page.goto(base)
    film = wait_for_film(page)
    expect(film).to_have_js_property("loop", True)
    expect(film).to_have_js_property("playsInline", True)
    expect(page.locator("#hero-film-description")).not_to_be_empty()
    page.get_by_role("link", name="Encontrar minha bateria").first.click(trial=True)
    page.get_by_role("link", name="Meu carro não liga").first.click(trial=True)
    if screenshots:
        page.wait_for_function("() => document.querySelector('#hero-film').currentTime >= 1.2")
        expect(film).to_have_css("opacity", "1")
        page.screenshot(path=str(Path(screenshots) / "power-film-desktop.png"))

    page.evaluate("scrollTo({top: document.body.scrollHeight, behavior: 'instant'})")
    expect(film).to_have_js_property("paused", True)
    page.evaluate("scrollTo({top: 0, behavior: 'instant'})")
    wait_for_film(page)

    play = page.locator("[data-film-play]")
    expect(play).to_have_accessible_name("Pausar filme")
    play.focus()
    page.keyboard.press("Space")
    expect(film).to_have_js_property("paused", True)
    expect(film).to_have_class(re.compile(r"\bis-visible\b"))
    expect(play).to_have_accessible_name("Continuar filme")
    film.evaluate("film => { film.currentTime = Math.min(3, film.duration / 2); }")
    page.wait_for_function("() => document.querySelector('#hero-film').currentTime > 1")
    page.locator("[data-film-replay]").click()
    wait_for_film(page)
    assert film.evaluate("film => film.currentTime") < 2, "O filme não retornou ao início."

    film.evaluate("""film => new Promise(resolve => {
        film.addEventListener('seeked', resolve, { once: true });
        film.currentTime = film.duration - 0.35;
    })""")
    page.wait_for_function("() => document.querySelector('#hero-film').currentTime < 1")
    expect(film).to_have_js_property("paused", False)

    page.emulate_media(reduced_motion="reduce")
    expect(film).to_have_js_property("paused", True)
    expect(film).not_to_have_class(re.compile(r"\bis-visible\b"))
    assert not page_errors, page_errors
    assert not console_errors, console_errors
    assert not bad_requests, bad_requests
    context.close()


def test_hero_motion_preferences(browser, base, offline, screenshots):
    for reduced, save_data in [("reduce", False), ("no-preference", True)]:
        context = browser.new_context(
            viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True, reduced_motion=reduced,
        )
        if offline:
            install_offline_fixture(context)
        if save_data:
            context.add_init_script("Object.defineProperty(navigator.connection, 'saveData', { value: true });")
        page = context.new_page()
        cdp = context.new_cdp_session(page)
        cdp.send("Emulation.setCPUThrottlingRate", {"rate": 4})
        media_requests = []
        page.on("request", lambda request: media_requests.append(request.url) if is_video_url(request.url) else None)
        page.goto(base, wait_until="networkidle")
        film = page.locator("#hero-film")
        expect(film).to_have_js_property("paused", True)
        assert not media_requests, media_requests
        expect(page.locator(".hero-media picture img")).to_be_visible()
        play = page.locator("[data-film-play]")
        expect(play).to_have_accessible_name("Reproduzir filme")
        play.tap()
        wait_for_film(page)
        assert media_requests, "Nenhum vídeo foi solicitado após a ação do visitante."
        assert page.evaluate("document.documentElement.scrollWidth === document.documentElement.clientWidth")
        if screenshots and save_data:
            page.wait_for_function("() => document.querySelector('#hero-film').currentTime >= 1.2")
            expect(film).to_have_css("opacity", "1")
            page.screenshot(path=str(Path(screenshots) / "power-film-mobile.png"))
        context.close()


def test_hero_media_failure(browser, base, offline):
    context = browser.new_context(
        viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True, reduced_motion="no-preference",
    )
    if offline:
        install_offline_fixture(context)
    context.route(re.compile(r"\.webm(?:\?|$)"), lambda route: route.abort())
    page = context.new_page()
    page.goto(base)
    video = wait_for_film(page)
    assert video.evaluate("video => video.currentSrc.endsWith('.mp4')")

    context.route(re.compile(r"\.mp4(?:\?|$)"), lambda route: route.abort())
    page.goto(base)
    status = page.locator("[data-film-status]")
    expect(status).to_contain_text("O filme está indisponível", timeout=20000)
    expect(status).to_be_visible()
    expect(video).to_have_js_property("paused", True)
    expect(video).not_to_have_class(re.compile(r"\bis-visible\b"))
    poster = page.locator(".hero-media picture img")
    expect(poster).to_be_visible()
    expect(poster).to_have_js_property("complete", True)
    assert poster.evaluate("image => image.naturalWidth > 0"), "A imagem alternativa não carregou."
    page.get_by_role("link", name="Encontrar minha bateria").first.click(trial=True)
    page.get_by_role("link", name="Meu carro não liga").first.click(trial=True)
    context.close()


def test_battery_education(page, base):
    page.goto(base)
    section = page.locator("[data-battery]")
    section.get_by_text("Terminais e tampa", exact=True).click()
    expect(section.get_by_text("Os polos positivo", exact=False)).to_be_visible()
    load = section.locator("[data-battery-load]")
    webgl = page.evaluate("() => Boolean(document.createElement('canvas').getContext('webgl2'))")
    load.click()
    slider = section.get_by_role("slider", name="Separação das peças")
    if webgl:
        expect(slider).to_be_visible(timeout=20000)
        slider.focus()
        page.keyboard.press("End")
        expect(slider).to_have_value("100")
        expect(section.locator("[data-battery-scroll]")).to_be_hidden()
    else:
        expect(section.locator(".battery-poster")).to_be_visible()
        expect(section.locator(".battery-status")).to_contain_text("indisponível")


def test_catalog(page, base):
    page.goto(urljoin(base, "baterias.html"))
    page.locator("[data-technical] summary").click()
    search = page.locator("#catalog-search")
    search.fill("Moura mf60ad")
    expect(page.locator("[data-catalog-product]:visible")).to_have_count(1)
    page.locator("#catalog-filter-technology").select_option("AGM")
    expect(page.locator("[data-catalog-empty]")).to_be_visible()
    page.locator("[data-catalog-reset]").click()
    expect(search).to_have_value("")
    search.fill("mf60ad")
    page.locator("[data-catalog-product]:visible").get_by_role("link", name="Ver detalhes de Moura MF60AD").click()
    expect(page).to_have_url(re.compile(r"/produto-moura-mf60ad\.html$"))
    expect(page.locator("main h1")).to_contain_text("MF60AD")


def test_garage(context, page, base):
    page.goto(urljoin(base, "power-garage.html"))
    form = page.locator("#garage-consulta")
    expect(form).to_be_visible()
    expect(form.locator("[name=brand]")).to_be_disabled()

    def select(field, value):
        form.locator(f"[name={field}]").select_option(value)

    select("type", "SUV")
    select("brand", "Chevrolet")
    select("model", "Tracker")
    select("year", "2023")
    select("engine", "1.0 Turbo")
    select("version", "LT automático")
    select("startStop", "sim")
    select("product", "moura-mf60ad")
    form.locator("button[type=submit]").click()
    result = page.locator("#garage-result")
    expect(result).to_have_attribute("data-status", "compatible")
    expect(result).to_contain_text("Tracker")
    href = result.locator("a[href^='https://wa.me/']").first.get_attribute("href")
    message = parse_qs(urlsplit(href).query)["text"][0]
    assert "Tracker" in message and "MF60AD" in message, message

    select("product", "heliar-hefb60hd")
    form.locator("button[type=submit]").click()
    expect(result).to_have_attribute("data-status", "confirm")

    select("product", "moura-m60gd")
    form.locator("button[type=submit]").click()
    expect(result).to_have_attribute("data-status", "incompatible")
    select("type", "Caminhão")
    expect(form.locator("[name=model]")).to_have_value("")
    expect(result).to_be_hidden()
    form.locator("button[type=submit]").click()
    expect(result).to_have_attribute("data-status", "unknown")

    start = page.locator("[data-viewer-start]")
    if page.evaluate("() => Boolean(document.createElement('canvas').getContext('webgl2'))"):
        start.click()
        explore = page.locator("[data-explore]")
        expect(explore).to_be_visible(timeout=60000)
        explore.click()
        expect(explore).to_have_attribute("aria-expanded","true")
        expect(page.locator("[data-viewer-reset]")).to_be_visible()
        hood = page.locator("[data-viewer-hood]")
        if hood.is_visible():
            hood.click()
            expect(hood).to_have_attribute("aria-expanded", "true")
            page.locator("[data-viewer-install]").click()
            expect(page.locator("[data-viewer-status]")).to_contain_text("Demonstração ilustrativa concluída")
        page.locator("[data-viewer-reset]").click()
        if hood.is_visible():
            expect(hood).to_have_attribute("aria-expanded", "false")
        print("Power Garage: visualização GLB, capô ilustrativo e redefinição da câmera.")
    else:
        expect(page.locator("[data-viewer-poster]")).to_be_visible()
        print("Power Garage: visualização estática em navegador sem WebGL2.")

    pattern = "**/assets/models/*.glb*"
    context.route(pattern, lambda route: route.abort())
    page.goto(urljoin(base, "power-garage.html"))
    if start.is_visible():
        start.click()
        expect(page.locator("[data-viewer-status]")).to_contain_text("continua disponível")
    expect(page.locator("[data-viewer-poster]")).to_be_visible()
    expect(page.locator("#garage-consulta")).to_be_visible()
    context.unroute(pattern)


def audit_accessibility(page, base, script):
    axe = Path(script).read_text(encoding="utf-8")
    violations = []
    for route in ROUTES:
        page.goto(urljoin(base, route))
        page.evaluate(axe)
        problems = page.evaluate("""async () => {
            const results = await axe.run({
                runOnly: {
                    type: 'tag',
                    values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']
                }
            });
            return results.violations.map(({ id, nodes }) => [id, nodes.map(({ target }) => target)]);
        }""")
        violations.extend((route or "index.html", problem) for problem in problems)
    assert not violations, "\n".join(str(violation) for violation in violations)
    print(f"axe-core: {len(ROUTES)} rotas, sem violações detectadas pelas regras automatizadas executadas.")


def main():
    if len(sys.argv) != 2:
        raise SystemExit("Uso: python tests/browser_smoke.py --offline ou http://localhost:3000/")
    offline = sys.argv[1] == "--offline"
    if offline and not (DIST / "index.html").is_file():
        raise SystemExit("Execute npm run build antes da validação offline.")
    base = OFFLINE_BASE if offline else sys.argv[1].rstrip("/") + "/"
    origin = urlsplit(base).netloc
    with sync_playwright() as playwright:
        flags = ["--no-proxy-server", "--host-resolver-rules=MAP * ~NOTFOUND"] if offline else []
        browser = playwright.chromium.launch(executable_path=os.getenv("CHROMIUM_EXECUTABLE"), args=flags)
        context = browser.new_context(reduced_motion="reduce")
        if offline:
            install_offline_fixture(context)
        page = context.new_page()
        errors = []
        bad_requests = []
        page.on("pageerror", lambda err: errors.append(str(err)))
        page.on(
            "response",
            lambda response: bad_requests.append((response.status, response.url))
            if response.status >= 400
            and urlsplit(response.url).netloc == origin
            and not urlsplit(response.url).path.endswith("/404.html")
            else None,
        )

        assert page.evaluate("matchMedia('(prefers-reduced-motion: reduce)').matches")
        screenshots = os.getenv("POWER_SCREENSHOTS")
        with_film = hero_video_configured()
        if with_film:
            test_hero_playback(browser, base, offline, screenshots)
            test_hero_motion_preferences(browser, base, offline, screenshots)
            test_hero_media_failure(browser, base, offline)
            print("Filme: reprodução sem som, pausa, retomada, economia de dados, movimento reduzido e fallback de mídia.")
        else:
            test_layered_hero(browser, base, offline, screenshots)
            print("BMW em camadas: seis formatos, imagem responsiva, CTAs por teclado e toque e nenhuma requisição de vídeo ou 3D.")
        test_responsive(page, base)
        print(f"Layout Chromium: {len(ROUTES)} rotas × {len(WIDTHS)} larguras.")
        test_navigation(page, base)
        test_battery_education(page, base)
        test_catalog(page, base)
        test_garage(context, page, base)
        test_sos(context, page, base)
        test_on_demand_map(context, page, base)
        test_without_javascript(browser, base, offline)
        test_not_found(context, base)
        assert not errors, errors
        assert not bad_requests, bad_requests
        if axe_script := os.getenv("AXE_JS"):
            page.set_viewport_size({"width": 1440, "height": 900})
            audit_accessibility(page, base, axe_script)
        if screenshots and with_film:
            sizes = [((1440, 900), "desktop"), ((768, 1024), "tablet"), ((390, 844), "mobile")]
            for size, name in sizes:
                page.set_viewport_size({"width": size[0], "height": size[1]})
                page.goto(base, wait_until="networkidle")
                page.screenshot(path=str(Path(screenshots) / f"power-{name}.png"))
        browser.close()
    print(f"Chromium: {len(ROUTES)} rotas e {len(WIDTHS)} larguras; formulário SOS, geolocalização e mapa sob demanda.")


if __name__ == "__main__":
    main()
