import logging

from fastapi import FastAPI, Request
from fastapi.responses import HTMLResponse
from fastapi.staticfiles import StaticFiles

from . import config, pages
from .api import router as api_router
from .db import Store

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(name)s %(levelname)s %(message)s")

CSP = (
    "default-src 'self'; "
    "img-src 'self' data:; "
    "style-src 'self' https://fonts.googleapis.com; "
    "font-src https://fonts.gstatic.com; "
    "script-src 'self' https://challenges.cloudflare.com; "
    "frame-src https://challenges.cloudflare.com; "
    "connect-src 'self'; "
    "base-uri 'none'; form-action 'self'; object-src 'none'"
)


def create_app() -> FastAPI:
    app = FastAPI(
        title=config.APP_NAME,
        docs_url=None,
        redoc_url=None,
        openapi_url=None,
    )
    app.state.store = Store(config.DATABASE_PATH)
    app.mount(
        "/static",
        StaticFiles(directory=str(config.BASE_DIR / "ui" / "static")),
        name="static",
    )

    @app.get("/", response_class=HTMLResponse)
    def home():
        return pages.shell("home", "Movie recap narration", pages.HOME)

    @app.get("/start", response_class=HTMLResponse)
    def start():
        return pages.shell("start", "Get Started", pages.start_page())

    @app.get("/studio", response_class=HTMLResponse)
    def studio():
        return pages.shell("studio", "Speaker studio", pages.STUDIO)

    @app.get("/dashboard", response_class=HTMLResponse)
    def dashboard():
        return pages.shell("dashboard", "Payment dashboard", pages.DASHBOARD)

    @app.get("/docs", response_class=HTMLResponse)
    def docs():
        return pages.shell("docs", "Docs", pages.DOCS)

    @app.get("/about", response_class=HTMLResponse)
    def about():
        return pages.shell("about", "About", pages.ABOUT)

    app.include_router(api_router)

    @app.middleware("http")
    async def harden(request: Request, call_next):
        response = await call_next(request)
        response.headers["Content-Security-Policy"] = CSP
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "no-referrer"
        response.headers["Permissions-Policy"] = "geolocation=(), camera=(), microphone=()"
        response.headers["Cross-Origin-Opener-Policy"] = "same-origin"
        response.headers["Server"] = "recap"
        if not request.url.path.startswith("/static/"):
            response.headers["Cache-Control"] = "no-store"
        return response

    return app


app = create_app()
