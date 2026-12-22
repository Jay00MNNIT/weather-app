# Weather App 🌦️

A responsive weather web app. Search any city and see the current weather, air quality, sunrise and sunset, an hourly and 5-day forecast, and a photo of the city in the background. A small FastAPI backend keeps the API key secret.

**Live demo:** _add the link after deployment_

![Screenshot](screenshots/weather-report.png)

## Features

- City search with suggestions while typing 
- "Use my location" button (Geolocation API)
- Temperature, feels like, humidity, wind, pressure and visibility
- Live local date and time of the searched city
- Sunrise and sunset times
- Air quality as US AQI (0 to 500), plus a comparison with the WHO PM2.5 guideline
- NExt 24 hours (every 3 hours) and 5-day forecast
- °C / °F toggle that remebers your choice
- Recent searches saved in the browser (`localStorage`)
- City photo as background, loading spinner, and clear error messages

## Tech stack

| Part | Technology |
|---|---|
| Frontend | HTML, CSS, JavaScript (fetch, async/await) |
| Backend | Python, FastAPI, httpx |
| Data | OpenWeatherMap API (weather, air pollution, forecast, geocoding), Wikipedia
API (city photo) |

## How it works

```
Browser -> FastAPI backend -> OpenWeatherMap
            (API key in .env)
```

The browser never sees the API key. The backend combines three OpenWeather calls into one response and allows requests only from approved websites (CORS).

## Run locally

1. Get a free key from [openweathermap.org](https://openweathermap.org/api).
2. Start the backend:

```bash
cd backend
python -m venv .venv
# Windows Powershell: .venv\Scripts\activate
# Git Bash:            source .venv/Scripts/activate
pip install -r requirements.txt
# copy .env.example to .env and put your key inside
python -m uvicorn main:app --reload
```

3. Open `weather.html` with the VS Code ** Live Server** extension.

## Project structure

```
weather.html    weather.css script.js
backend/
    main.py requirements.txt    .env.example
```

## What I learned

- Keeping API keys out of frontend code by using a backend proxy
- Reading browser console and server logs to debug (for example, a one-letter typo in a hostname)
- Converting PM2.5 and PM10 into AQI with linear interpolation between breakpoints
- Handling time zones with the city's UTC offset
- Using `localStorage` safely with `try/catch`, and debouncing search requests

## Limitations

- AQI is and estimate from live PM2.5 and PM10 values. Official AQI uses 24-hour averages.
- The free OpenWeather plan gives forecast data every 3 hours, not every hour.
- City phots come from Wikipedia, so some cities have no photo.

## Credits

Weather data by OpenWeatherMap. City photos from Wikipedia.
