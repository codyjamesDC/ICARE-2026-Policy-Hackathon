"""Vercel entrypoint: exposes the FastAPI ASGI ``app`` defined in ``api/main.py``."""
from api.main import app  # noqa: F401
