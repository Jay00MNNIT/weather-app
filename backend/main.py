import asyncio
import os
from typing import Optional

import httpx
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware

load_dotenv()   # reads the secret key from the .env file
API_KEY = os.getenv("OPENWEATHER_API_KEY")
BASE = "https://api.openweathermap.org"

app = FastAPI(title="Weather App Backend")

origins = os.getenv("ALLOWED_ORIGINS", "https://127.0.0.1:5500, http://localhost:5500").split(",")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in origins if o.strip()],
    allow_methods=["GET"],
    allow_headers=["*"],
)


async def ow_get(client: httpx.AsyncClient, path: str, **params):
    """Call OpenWeather with the secret key and return the JSON."""

    try:
        r = await client.get(f"{BASE}{path}", params={**params, "appid": API_KEY})
    except httpx.RequestError as e:
        print("OpenWeather request failed:", repr(e))
        raise HTTPException(status_code=502, detail="Cannot reach OpenWeather")
    if r.status_code == 401:
        raise HTTPException(status_code=500, detail="Server API key problem")
    if r.status_code != 200:
        raise HTTPException(status_code=r.status_code, detail="OpenWeather error")
    return r.json()


@app.get("/")
def health():
    return {"status": "ok"}


@app.get("/api/weather")
async def weather(
    q: Optional[str] = None,
    lat: Optional[float] = None,
    lon: Optional[float] = None,
):
    if not API_KEY:
        raise HTTPException(status_code=500, detail="Server API key is missing")
    if not q and (lat is None or lon is None):
        raise HTTPException(status_code=400, detail="Send q, or lat and lon")

    place = {"q": q} if q else {"lat": lat, "lon": lon}
    async with httpx.AsyncClient(timeout=10) as client:
        w = await ow_get(client, "/data/2.5/weather", units="metric", **place)
        coords = {"lat": w["coord"]["lat"], "lon": w["coord"]["lon"]}
        # air quality and forecast run at the same time
        air, fc = await asyncio.gather(
            ow_get(client, "/data/2.5/air_pollution", **coords),
            ow_get(client, "/data/2.5/forecast", units="metric", **coords),
        )
    return {"w": w, "air": air, "fc": fc}


@app.get("/api/suggest")
async def suggest(q: str = Query(..., min_length=2)):
    if not API_KEY:
        raise HTTPException(status_code=500, detail="Server API key is missing")
    async with httpx.AsyncClient(timeout=10) as client:
        return await ow_get(client, "/geo/1.0/direct", q=q, limit=5)
    