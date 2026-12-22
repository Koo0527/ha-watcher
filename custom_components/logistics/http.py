"""HTTP view serving the Lovelace card JS."""

from __future__ import annotations

import logging
import os

from aiohttp import web
from homeassistant.components.http import HomeAssistantView

_LOGGER = logging.getLogger(__name__)

CARD_FILE = os.path.join(os.path.dirname(__file__), "lovelace", "logistics-card.js")


class CardView(HomeAssistantView):
    """Serve /api/logistics/card.js so the dashboard can load the custom card.

    HomeAssistantView 不定义 __init__，只能通过类属性配置，必须无参构造。
    """

    url = "/api/logistics/card.js"
    name = "api:logistics:card"

    async def get(self, request: web.Request) -> web.Response:
        if not os.path.isfile(CARD_FILE):
            return web.Response(status=404, text="card not found")
        return web.FileResponse(
            CARD_FILE,
            headers={
                "Cache-Control": "no-cache",
                "Content-Type": "application/javascript; charset=utf-8",
            },
        )
