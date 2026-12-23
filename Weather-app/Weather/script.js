const BACKEND = ["127.0.0.1", "localhost"].includes(location.hostname)
    ? "http://127.0.0.1:8000"
    : "https://weather-app-dlry.onrender.com";
const $ = (selector) => document.querySelector(selector);

let unit ="C";
let lastData = null;
try {
    unit = localStorage.getItem("unit") === "F" ? "F" : "C";
}
catch {}

// show a temperature in the selected unit 
const t = (c) => (unit === "F" ? Math.round((c * 9) / 5 + 32) + "°F" : Math.round(c) + "°C");

const icons = {
    Clouds: "Cloudy.png",
    Clear: "sunny.png",
    Rain: "rain-42151.png",
    Drizzle: "drizzle.png",
    Mist: "mist.png",
};

// US EPA breakpoints (2024): [conc low, conc high, AQI low, AQI high]
const PM25 = [[0,9,0,50],[9.1,35.4,51,100],[35.5,55.4,101,150],[55.5,125.4,151,200],[125.5,224.4,201,300],[225.5,325.4,301,500]];
const PM10 = [[0,54,0,50],[55,154,51,100],[155,254,101,150],[255,354,151,200],[355,424,201,300],[425,504,301,400],[505,604,401,500]];

const aqiLevels =[
    [50, "Good", "#2ecc71"],
    [100, "Moderate", "#facc15"],
    [150, "Unhealthy for Sensitive Groups", "#fb923c"],
    [200, "Unhealthy", "#f87171"],
    [300, "Very Unhealthy", "#c084fc"],
    [500, "Hazardous", "#e11d48"],
];

function subIndex(c, table) {
    for (const [cl, ch, il, ih] of table) {
        if (c <= ch) return Math.round(((ih - il) / (ch - cl)) * (c - cl) + il);
    }
    return 500;
}

function aqiCategory(value) {
    const [, label, color] = aqiLevels.find((l) => value <= l[0]) || aqiLevels[5];
    return { label, color };
}

let clockTimer = null;

// Convert a UTC unix time (seconds) to the city's local time using its offset.
function cityTime(unix, offset, options) {
    return new Date((unix + offset) * 1000).toLocaleString("en-IN", { timeZone: "UTC",
        ...options });
}

async function getJSON(url) {
    const response = await fetch(url);
    if (!response.ok) {
        const error = new Error("Request failed");
        error.status = response.status;
        throw error;
    }
    return response.json();
}

function showError(message) {
    $(".error").textContent = message;
    $(".error").style.display = "block";
    $(".weather").style.display = "none";
}

async function loadWeather(query) {
    $("#loader").style.display = "block";   // new: show spinner
    $(".error").style.display = "none";     // new: hide the old error
    // new: show the message if loading takes longer than 5 seconds 
    const wakeTimer = setTimeout(() => { $("#wake").style.display = "block"; }, 5000);

    try {
        const {w, air, fc } = await getJSON(`${BACKEND}/api/weather?${query}`);
        render(w, air, fc);
    }
    catch (err) {
        console.error(err);
        if (err.status === 404) showError("Invalid City Name");
        else if (err.status >= 500) showError("Server problem. Please try again later.");
        else showError("Something went wrong. Check your internet and try again.");
    }
    finally {
        clearTimeout(wakeTimer);
        $("#wake").style.display = "none";
        $("#loader").style.display = "none";    // new: hide spinner
    }
}

function render(w, air, fc) {
    lastData = [w, air, fc];
    const offset = w.timezone;  // seconds from UTC for this city
    const main = w.weather[0].main;

    $(".city").textContent = `${w.name}, ${w.sys.country}`;
    $(".temp").textContent = t(w.main.temp);
    $(".desc").textContent = w.weather[0].description;
    $(".weather-icon").src = icons[main] ||
`https://openweathermap.org/img/wn/${w.weather[0].icon}@2x.png`;

    $("#humidity").textContent = w.main.humidity + "%";
    $("#wind").textContent = (w.wind.speed * 3.6).toFixed(1) + "km/h";  // API gives m/s
    $("#feels").textContent = t(w.main.feels_like);
    $("#pressure").textContent = w.main.pressure + "hPa";
    $("#visibility").textContent = (w.visibility / 1000).toFixed(1) + " km";
    $("#sunrise").textContent = cityTime(w.sys.sunrise, offset, { hour: "2-digit", minute: "2-digit"});
    $("#sunset").textContent = cityTime(w.sys.sunset, offset, { hour: "2-digit", minute: "2-digit"});

   const { pm2_5, pm10 } = air.list[0].components;
   const aqi = Math.max(subIndex(pm2_5, PM25), subIndex(pm10, PM10));
   const cat = aqiCategory(aqi);
   const aqiEl = $("#aqi");
   aqiEl.textContent = `${aqi} - ${cat.label}`;
   aqiEl.style.color = cat.color;
   $("#who").textContent = `PM2.5 is ${(pm2_5 / 15).toFixed(1)}x the WHO 24-hour guideline (15 µg/m³)`;

    // Live clock for the searched city 
    clearInterval(clockTimer);
    const tick = () => {
        $(".datetime").textContent = cityTime(Date.now() / 1000, offset, {
            weekday: "short", day: "numeric", month: "short", year: "numeric",
            hour: "2-digit", minute: "2-digit", second: "2-digit",
        });
    };
    tick();
    clockTimer = setInterval(tick, 1000);

    // Forecast: one reading per day (around noon)
    const days = fc.list.filter((item) => item.dt_txt.includes("12:00:00")).slice(0, 5);
    $("#forecast").innerHTML = days.map((d) => `
    <div class="day">
        <p>${cityTime(d.dt, offset, { weekday: "short" })}</p>
        <img src="https://openweathermap.org/img/wn/${d.weather[0].icon}.png"
        alt="${d.weather[0].main}">
        <p>${t(d.main.temp)}</p>
        <div>`).join("");

        // Next 24 hours: first 8 points (every 3 hours)
        const hours = fc.list.slice(0, 8);
        $("#hourly").innerHTML = hours.map((h) => `
        <div class="hour">
            <p>${cityTime(h.dt, offset, { hour: "2-digit", minute: "2-digit" })}</p>
            <img src="https://openweathermap.org/img/wn/${h.weather[0].icon}.png" alt="${h.weather[0].main}">
            <p>${t(h.main.temp)}</p>
            <p class="rain">🌧️ ${Math.round(h.pop * 100)}%</p>
        </div>`).join("");

        saveRecent(w.name);

        $(".error").style.display = "none";
        $(".weather").style.display = "block";

        setCityBackground(w.name);
    }

    function searchCity() {
        const city = $("#searchTxt").value.trim();
        if (!city)  return showError("Please enter a city name.");
        loadWeather(`q=${encodeURIComponent(city)}`);
    }

    $("#searchBtn").addEventListener("click", searchCity);
    $("#searchTxt").addEventListener("keydown", (e) => { if (e.key === "Enter") searchCity(); });

    $("#locBtn").addEventListener("click", () => {
        if (!navigator.geolocation) return showError("Location is not supported in this browser.");
        navigator.geolocation.getCurrentPosition(
            (pos) => {
                console.log(pos.coords.latitude, pos.coords.longitude, pos.coords.accuracy);
                 loadWeather(`lat=${pos.coords.latitude}&lon=${pos.coords.longitude}`);
                },
            () => showError("Location permission was denied.")
        );
    });

let debounceTimer;

$("#searchTxt").addEventListener("input", (e) => {
    clearTimeout(debounceTimer);
    const text = e.target.value.trim();
    if (text.length < 2) return;

    // wait 300 ms after the user stops typing 
    debounceTimer = setTimeout(async () => {
        try {
            const places = await getJSON(`${BACKEND}/api/suggest?q=${encodeURIComponent(text)}`);
            $("#cityList").innerHTML = places
                .map((p) => `<option value="${p.name},${p.country}" label="${p.state || ""}"></option>`)
                .join("");
        } catch (err) {
            console.error(err);
        }
    }, 300);
});

async function setCityBackground(city) {
    try {
        const res = await fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(city)}`);
        if (!res.ok) throw new Error("No page");
        const data = await res.json();
        if (!data.thumbnail) throw new Error("No image");

        const url = data.thumbnail.source.replace(/\/\d+px-/, "/1280px-");   // bigger image
        const img = new Image();
        img.onload = () => {
            document.body.style.backgroundImage = 
            `linear-gradient(rgba(0,0,0,0.35), rgba(0,0,0,0.35)), url("${url}")`;
        };
        img.src = url;
    } catch (err) {
        document.body.style.backgroundImage = "none";   // back to the normal colour
    }
}
    function getRecent() {
        try {
            return JSON.parse(localStorage.getItem("recentCities")) || [];
        }
        catch {
            return [];
        }
    }

    function saveRecent(city) {
        const list = getRecent().filter((c) => c.toLowerCase() !== city.toLowerCase());
        list.unshift(city); // newest first
        localStorage.setItem("recentCities", JSON.stringify(list.slice(0, 5)));
        renderRecent();
    }

    function renderRecent() {
        $("#recent").innerHTML = getRecent()
        .map((c) => `<button class="chip" data-city="${c}">${c}</button>`)
        .join("");
    }

    $("#recent").addEventListener("click", (e) => {
        const city = e.target.dataset.city;
        if (!city) return;
        $("#searchTxt").value = city;
        loadWeather(`q=${encodeURIComponent(city)}`);
    });

    renderRecent(); // show saved cities when the page opens

    function updateUnitBtn() {
        $("#unitBtn").textContent = unit === "C" ? "°F" : "°C";
    }

    $("#unitBtn").addEventListener("click", () => {
        unit = unit === "C" ? "F" : "C";
        try { localStorage.setItem("unit", unit); }
        catch{}
        updateUnitBtn();
        if (lastData) render(...lastData);
    });

    updateUnitBtn();
    fetch(`${BACKEND}/`).catch(() => {});