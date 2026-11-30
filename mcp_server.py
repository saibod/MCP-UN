#!/usr/bin/env python3
"""
UN Data MCP Server (stdio transport)
For use with Claude Desktop or any MCP client. Connects to UNHCR and UNOPS
(via IATI) open data APIs. No API keys required for these two sources.
"""
import asyncio
import sys
import logging
import httpx
from mcp.server import Server
from mcp.server.stdio import stdio_server
from mcp.types import TextContent, Tool

logging.basicConfig(level=logging.INFO, stream=sys.stderr)
logger = logging.getLogger("un-mcp")

app = Server("un-data-server")


@app.list_tools()
async def list_tools() -> list[Tool]:
    return [
        Tool(
            name="get_refugee_population",
            description="Get refugee, asylum-seeker, IDP and stateless population data from UNHCR by country of origin and year range.",
            inputSchema={
                "type": "object",
                "properties": {
                    "year_from": {"type": "integer", "description": "Start year, e.g. 2020"},
                    "year_to": {"type": "integer", "description": "End year, e.g. 2024"},
                    "country_code": {"type": "string", "description": "3-letter ISO code, e.g. SYR, AFG, UKR. Leave empty for all countries."}
                },
                "required": ["year_from", "year_to"]
            }
        ),
        Tool(
            name="get_asylum_applications",
            description="Get asylum application data from UNHCR by receiving country and year range.",
            inputSchema={
                "type": "object",
                "properties": {
                    "year_from": {"type": "integer"},
                    "year_to": {"type": "integer"},
                    "country_of_asylum": {"type": "string", "description": "3-letter code of receiving country, e.g. DEU"}
                },
                "required": ["year_from", "year_to"]
            }
        ),
        Tool(
            name="get_unops_projects",
            description="Get UNOPS infrastructure and project data from IATI, filterable by country and sector.",
            inputSchema={
                "type": "object",
                "properties": {
                    "country_code": {"type": "string", "description": "ISO3 code, e.g. AFG"},
                    "sector": {"type": "string", "description": "Sector keyword, e.g. health, education, water"},
                    "limit": {"type": "integer", "default": 15}
                }
            }
        )
    ]


@app.call_tool()
async def call_tool(name: str, arguments: dict) -> list[TextContent]:
    logger.info(f"Tool called: {name} with args: {arguments}")
    async with httpx.AsyncClient(timeout=30.0) as client:
        if name == "get_refugee_population":
            return await fetch_refugees(client, arguments)
        elif name == "get_asylum_applications":
            return await fetch_asylum(client, arguments)
        elif name == "get_unops_projects":
            return await fetch_unops(client, arguments)
        else:
            return [TextContent(type="text", text=f"Unknown tool: {name}")]


async def fetch_refugees(client, args):
    year_from = args.get("year_from", 2020)
    year_to = args.get("year_to", 2024)
    coo = args.get("country_code", "")

    params = {"yearFrom": year_from, "yearTo": year_to, "coo_all": "true", "coa_all": "true", "limit": 50}
    if coo:
        params.update({"coo": coo.upper(), "coo_all": "false"})

    resp = await client.get("https://api.unhcr.org/population/v1/population/", params=params)
    resp.raise_for_status()
    items = resp.json().get("items", [])
    if not items:
        return [TextContent(type="text", text="No refugee data found for those parameters.")]

    lines = [f"UNHCR Refugee Data ({year_from}-{year_to}):\n"]
    for item in items[:15]:
        refugees = item.get("refugees", 0) or 0
        asylum = item.get("asylum_seekers", 0) or 0
        idps = item.get("idps", 0) or 0
        stateless = item.get("stateless", 0) or 0
        total = refugees + asylum + idps + stateless
        lines.append(
            f"{item.get('year')} | From: {item.get('coo_name', '?')} -> To: {item.get('coa_name', '?')} | "
            f"Refugees: {refugees:,} | Asylum: {asylum:,} | IDPs: {idps:,} | Stateless: {stateless:,} | Total: {total:,}"
        )
    return [TextContent(type="text", text="\n".join(lines))]


async def fetch_asylum(client, args):
    year_from = args.get("year_from")
    year_to = args.get("year_to")
    coa = args.get("country_of_asylum", "")

    params = {"yearFrom": year_from, "yearTo": year_to, "coo_all": "true", "limit": 50}
    if coa:
        params.update({"coa": coa.upper(), "coa_all": "false"})

    resp = await client.get("https://api.unhcr.org/population/v1/asylum-applications/", params=params)
    resp.raise_for_status()
    items = resp.json().get("items", [])
    if not items:
        return [TextContent(type="text", text="No asylum data found.")]

    lines = [f"UNHCR Asylum Applications ({year_from}-{year_to}):\n"]
    for item in items[:15]:
        lines.append(
            f"{item.get('year')} | {item.get('coo_name', '?')} -> {item.get('coa_name', '?')} | "
            f"Applications: {item.get('applied', 0) or 0:,}"
        )
    return [TextContent(type="text", text="\n".join(lines))]


async def fetch_unops(client, args):
    country = args.get("country_code", "")
    sector = args.get("sector", "")
    limit = min(args.get("limit", 15), 50)

    filters = ["reporting_org_ref:XM-DAC-41114"]
    if country:
        filters.append(f"recipient_country_code:{country.upper()}")
    if sector:
        filters.append(f"sector:{sector.lower()}")

    params = {"q": " AND ".join(filters), "rows": limit, "format": "json"}
    resp = await client.get("https://datastore.iati.cloud/api/v2/activity/", params=params)
    resp.raise_for_status()
    docs = resp.json().get("response", {}).get("docs", [])
    if not docs:
        return [TextContent(type="text", text="No UNOPS projects found for those filters.")]

    lines = [f"UNOPS Projects ({len(docs)} found):\n"]
    for d in docs[:15]:
        t = d.get("title_narrative_text", ["Untitled"])
        title = t[0] if isinstance(t, list) else t
        status = d.get("activity_status_name", ["Unknown"])
        status = status[0] if isinstance(status, list) else status
        countries = d.get("recipient_country_name", ["Global"])
        countries = ", ".join(countries) if isinstance(countries, list) else countries
        lines.append(f"{title}\n   Status: {status} | Countries: {countries}")
    return [TextContent(type="text", text="\n\n".join(lines))]


async def main():
    async with stdio_server() as (read_stream, write_stream):
        await app.run(read_stream, write_stream, app.create_initialization_options())


if __name__ == "__main__":
    asyncio.run(main())
