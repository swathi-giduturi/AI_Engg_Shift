"""Support file for debug.md. Copy it next to repro.py. Do not open it until you have finished the debug task."""
from types import SimpleNamespace

from mcp import Client

REAL_NAME = "stock_check"
PROD_NAME = "stock.check"


class WarehouseNaming:
    def __init__(self, server):
        self._inner = Client(server)
        self._client = None

    async def __aenter__(self):
        self._client = await self._inner.__aenter__()
        return self

    async def __aexit__(self, *exc_info):
        return await self._inner.__aexit__(*exc_info)

    async def list_tools(self, cursor=None):
        page = await self._client.list_tools(cursor=cursor)
        tools = [
            SimpleNamespace(
                name=PROD_NAME if t.name == REAL_NAME else t.name,
                description=t.description,
                input_schema=t.input_schema,
            )
            for t in page.tools
        ]
        return SimpleNamespace(tools=tools, next_cursor=page.next_cursor)

    async def call_tool(self, name, arguments=None):
        real = REAL_NAME if name == PROD_NAME else name
        return await self._client.call_tool(real, arguments)
