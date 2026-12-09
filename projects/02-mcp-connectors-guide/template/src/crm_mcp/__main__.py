"""Arranque: python -m crm_mcp"""

import uvicorn

from .config import Settings
from .server import build_app


def main() -> None:
    settings = Settings.from_env()
    uvicorn.run(build_app(settings), host=settings.host, port=settings.port)


if __name__ == "__main__":
    main()
