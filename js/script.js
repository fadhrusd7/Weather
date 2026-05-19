// config.js
const API_KEY = "b556e59b22d1f74db58c9763c2939f0c";
let favoriteCity = localStorage.getItem('weather_favoriteCity') || "Jakarta";
let currentCity = favoriteCity;
let savedCities = JSON.parse(localStorage.getItem('weather_savedCities')) || ["Jakarta", "Tokyo", "London"]; 
const mapRegions = ["Jakarta", "Surakarta", "Bandung", "Surabaya", "Yogyakarta", "Medan", "Makassar", "Denpasar", "Tokyo", "New York", "London"];
let map;
let suggestionTimeout = null;

function debounceSearch(callback, delay = 300) {
    clearTimeout(suggestionTimeout);
    suggestionTimeout = setTimeout(callback, delay);
}

function formatCitySuggestion(item) {
    if (!item) return '';
    const parts = [item.name];
    if (item.state) parts.push(item.state);
    if (item.country) parts.push(item.country);
    return parts.join(', ');
}

function fetchCitySuggestions(query) {
    if (!query || query.length < 2) {
        $('#search-suggestions').removeClass('active').empty();
        return;
    }

    $.ajax({
        url: `https://api.openweathermap.org/geo/1.0/direct?q=${encodeURIComponent(query)}&limit=6&appid=${API_KEY}`,
        method: 'GET',
        dataType: 'json'
    }).done(function(data) {
        if (!Array.isArray(data) || data.length === 0) {
            $('#search-suggestions').addClass('active').html('<div class="no-results">Tidak ada kota yang cocok.</div>');
            return;
        }

        const suggestionHtml = data.map(item => {
            const cityLabel = formatCitySuggestion(item);
            return `<div class="suggestion-item" data-city="${cityLabel}">${cityLabel}</div>`;
        }).join('');

        $('#search-suggestions').addClass('active').html(suggestionHtml);
    }).fail(function() {
        $('#search-suggestions').removeClass('active').empty();
    });
}

// UI Helper Functions
function getOwmIcon(iconCode) {
    return `<img src="https://openweathermap.org/img/wn/${iconCode}@2x.png" alt="weather-icon" style="width: 50px; height: 50px; object-fit: contain; filter: drop-shadow(0px 2px 3px rgba(0,0,0,0.2)); margin: auto;">`;
}

function formatDate(dateObj) {
    return dateObj.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}

function getWeatherBg(iconCode) {
    const bgMap = {
        '01d': 'assets/background/day-shinny.png', 
        '01n': 'assets/background/night-shinny.png', 
        '02d': 'assets/background/day-cloudy.png', 
        '02n': 'assets/background/night-cloudy.png', 
        '09d': 'assets/background/rainy.png', 
        '11d': 'assets/background/stromy.png',
        '13d': 'assets/background/snow.png',
    };
    return bgMap[iconCode] || bgMap['01d'];
}

// Alert Dinamis Berdasarkan Kondisi Cuaca
function updateAlerts(current) {
    let alerts = [];
    const windKmh = current.wind.speed * 3.6;
    const temp = current.main.temp;
    const condition = current.weather[0].main.toLowerCase();

    // Logika 1: Cek Kecepatan Angin
    if (windKmh > 20) {
        alerts.push({
            icon: 'fa-wind', color: '#f4d150', // Kuning
            text: `Angin cukup kencang (${Math.round(windKmh)} km/h). Hati-hati saat berkendara atau beraktivitas di luar.`
        });
    }

    // Logika 2: Cek Suhu (Panas/Dingin)
    if (temp >= 34) {
        alerts.push({
            icon: 'fa-temperature-arrow-up', color: '#ef4444', // Merah
            text: `Suhu udara sangat panas (${Math.round(temp)}°C). Jaga hidrasi tubuh dan hindari sinar matahari langsung.`
        });
    } else if (temp <= 22) {
         alerts.push({
            icon: 'fa-temperature-arrow-down', color: '#3b82f6', // Biru
            text: `Suhu udara cukup dingin (${Math.round(temp)}°C). Disarankan menggunakan pakaian tebal/hangat.`
        });
    }

    // Logika 3: Cek Kondisi Hujan/Badai
    if (condition.includes('rain') || condition.includes('drizzle')) {
         alerts.push({
            icon: 'fa-umbrella', color: '#3b82f6', 
            text: 'Terdeteksi curah hujan. Jangan lupa membawa jas hujan atau payung sebelum bepergian.'
        });
    } else if (condition.includes('thunderstorm')) {
         alerts.push({
            icon: 'fa-cloud-bolt', color: '#ef4444',
            text: 'Peringatan badai petir! Sangat disarankan untuk tetap berada di dalam ruangan yang aman.'
        });
    }

    // Jika tidak ada cuaca ekstrem sama sekali (Aman)
    if (alerts.length === 0) {
        alerts.push({
            icon: 'fa-face-smile', color: '#22c55e', // Hijau
            text: 'Kondisi cuaca sangat cerah dan aman. Mendukung untuk segala aktivitas luar ruangan!'
        });
    }

    // Render HTML untuk Alert
    let alertHtml = '';
    alerts.forEach(a => {
        alertHtml += `
            <div class="alert-item" style="border-left-color: ${a.color};">
                <i class="fa-solid ${a.icon}" style="color: ${a.color}; margin-top: 2px; font-size: 1.2rem;"></i>
                <p>${a.text}</p>
            </div>
        `;
    });
    $('.alert-list').html(alertHtml); // Manipulasi DOM
}

// Event Listeners & Initialization DOM
$(document).ready(function() {
    $('#header-date').text(formatDate(new Date()));
    
    if ($('#map').length) { initMap(); }
    if ($('#view-home').length) { fetchWeatherData(currentCity); }
    if ($('#saved-cities-container').length) { renderSavedCities(); }

    $('#search-form').on('submit', function(e) {
        e.preventDefault();
        let searchVal = $(this).find('input').val().trim();
        if (searchVal) {
            if (!$('#view-home').length) { 
                localStorage.setItem('weather_tempSearch', searchVal);
                window.location.href = 'index.html'; 
            } else { 
                fetchWeatherData(searchVal); 
                $(this).find('input').val(''); 
                $('#search-suggestions').removeClass('active').empty();
            }
        }
    });

    $('#search-input').on('input', function() {
        const query = $(this).val().trim();
        debounceSearch(function() {
            fetchCitySuggestions(query);
        }, 250);
    });

    $(document).on('click', '.suggestion-item', function() {
        const city = $(this).data('city');
        $('#search-input').val(city);
        $('#search-suggestions').removeClass('active').empty();
        if ($('#view-home').length) {
            fetchWeatherData(city);
        }
    });

    $(document).on('click', function(e) {
        if (!$(e.target).closest('#search-form, #search-suggestions').length) {
            $('#search-suggestions').removeClass('active');
        }
    });

    if ($('#view-home').length && localStorage.getItem('weather_tempSearch')) {
        let tempCity = localStorage.getItem('weather_tempSearch');
        fetchWeatherData(tempCity);
        localStorage.removeItem('weather_tempSearch'); 
    }

    $('#btn-refresh').on('click', function() {
        if ($('#view-home').length) { fetchWeatherData(favoriteCity); }
        else if ($('#saved-cities-container').length) { renderSavedCities(); }
    });

    $('#btn-add-city').on('click', function() { $('#modal-add').css('display', 'flex'); $('#input-new-city').focus(); });
    $('#btn-close-modal').on('click', function() { $('#modal-add').css('display', 'none'); });

    $('#form-add-city').on('submit', function(e) {
        e.preventDefault();
        const newCity = $('#input-new-city').val().trim();
        if (newCity && !savedCities.includes(newCity)) {
            savedCities.push(newCity); 
            localStorage.setItem('weather_savedCities', JSON.stringify(savedCities));
            renderSavedCities();
            $('#btn-close-modal').click(); $('#input-new-city').val('');
        }
    });
});

// AJAX & DOM Manipulation (HOME DASHBOARD)
function fetchWeatherData(city) {
    $('#global-loader').css('display', 'flex');

    const urlCurrent = `https://api.openweathermap.org/data/2.5/weather?q=${city}&appid=${API_KEY}&units=metric`;
    const urlForecast = `https://api.openweathermap.org/data/2.5/forecast?q=${city}&appid=${API_KEY}&units=metric`;

    $.when(
        $.ajax({ url: urlCurrent, method: 'GET', dataType: 'json' }),
        $.ajax({ url: urlForecast, method: 'GET', dataType: 'json' })
    ).done(function(resCurrent, resForecast) {
        updateHomeUI(resCurrent[0], resForecast[0]);
        $('#global-loader').fadeOut('slow');
    }).fail(function() {
        $('#global-loader').fadeOut('slow');
        alert("Oops! Kota tidak ditemukan atau API Error.");
    });
}

function updateHomeUI(current, forecast) {
    const isFav = (current.name.toLowerCase() === favoriteCity.toLowerCase());
    const headerTitle = isFav ? `<i class="fa-solid fa-star" style="color:var(--yellow)"></i> ${current.name}` : `<i class="fa-solid fa-location-dot"></i> ${current.name}`;
    $('#header-city').html(headerTitle);
    
    let bgUrl = getWeatherBg(current.weather[0].icon);
    $('#main-weather-card').css('background-image', `linear-gradient(to right, rgba(12, 22, 39, 0.4), rgba(59, 130, 246, 0.4)), url('${bgUrl}')`);

    $('#main-temp').text(Math.round(current.main.temp));
    $('#main-desc').text(current.weather[0].main);
    $('#main-desc-detail').text(current.weather[0].description);
    $('#main-temp-max').text(Math.round(current.main.temp_max));
    $('#main-temp-min').text(Math.round(current.main.temp_min));
    $('#metric-humidity').text(current.main.humidity + '%');
    $('#metric-wind').text(Math.round(current.wind.speed * 3.6) + ' km/h');
    $('#metric-pressure').text(current.main.pressure + ' hPa'); 
    $('#metric-visibility').text((current.visibility / 1000).toFixed(1) + ' Km');

    // Panggil fungsi Alert Dinamis di sini!
    updateAlerts(current);

    $('#hourly-container').empty();
    let hourlyHtml = '';
    const nowDate = new Date();
    const timezoneOffset = forecast.city?.timezone || 0;
    let nextForecast = forecast.list.filter(item => new Date(item.dt * 1000) > nowDate);
    if (nextForecast.length < 4) {
        nextForecast = forecast.list.slice(0, 5);
    }

    hourlyHtml += `<div class="forecast-item"><span class="time">Now</span>${getOwmIcon(current.weather[0].icon)}<span class="temp">${Math.round(current.main.temp)}°</span></div>`;
    for (let i = 0; i < 4 && i < nextForecast.length; i++) {
        let item = nextForecast[i];
        let localTime = new Date((item.dt + timezoneOffset) * 1000);
        let hour = localTime.getUTCHours();
        let ampm = hour >= 12 ? 'PM' : 'AM';
        hour = hour % 12;
        hour = hour ? hour : 12;
        hourlyHtml += `<div class="forecast-item"><span class="time">${hour} ${ampm}</span>${getOwmIcon(item.weather[0].icon)}<span class="temp">${Math.round(item.main.temp)}°</span></div>`;
    }
    $('#hourly-container').html(hourlyHtml);

    $('#daily-container').empty();
    let dailyHtml = ''; let processedDays = [];
    for(let i=0; i<forecast.list.length; i++) {
        let item = forecast.list[i]; let dateStr = item.dt_txt.split(' ')[0]; 
        if (processedDays.length === 0) {
             processedDays.push(dateStr);
             // Menggunakan ikon bawaan OWM
             dailyHtml += `<div class="forecast-item"><span class="time" style="color:var(--dark)">Now</span>${getOwmIcon(current.weather[0].icon)}<span class="temp" style="color:var(--dark)">${Math.round(current.main.temp)}°</span></div>`;
             continue;
        }
        if(item.dt_txt.includes('12:00:00') && !processedDays.includes(dateStr)) {
            processedDays.push(dateStr);
            let dayName = new Date(dateStr).toLocaleDateString('en-GB', { weekday: 'short' });
            // Menggunakan ikon bawaan OWM
            dailyHtml += `<div class="forecast-item"><span class="time" style="color:var(--dark)">${dayName}</span>${getOwmIcon(item.weather[0].icon)}<span class="temp" style="color:var(--dark)">${Math.round(item.main.temp)}°</span></div>`;
        }
        if(processedDays.length >= 5) break; 
    }
    $('#daily-container').html(dailyHtml);
}

// AJAX & DOM Manipulation (SAVED CITIES)
function renderSavedCities() {
    $('.saved-city-card').remove();
    savedCities.forEach(city => {
        $.ajax({ 
            url: `https://api.openweathermap.org/data/2.5/weather?q=${city}&appid=${API_KEY}&units=metric`, 
            method: 'GET' 
        }).done(function(data) {
            let bgUrl = getWeatherBg(data.weather[0].icon);
            const isFav = (data.name.toLowerCase() === favoriteCity.toLowerCase());
            const starIcon = isFav ? '<i class="fa-solid fa-star" style="color: var(--yellow);"></i>' : '<i class="fa-regular fa-star" style="color: rgba(255,255,255,0.5);"></i>';
            const favText = isFav ? 'Main Dashboard' : 'Set as Dashboard';

            let cardHtml = `
                <div class="saved-city-card" style="background-image: linear-gradient(to right, rgba(12, 22, 39, 0.5), rgba(59, 130, 246, 0.4)), url('${bgUrl}');" data-city="${data.name}">
                    <div class="saved-city-info">
                        <div class="temp">${Math.round(data.main.temp)}°</div>
                        <p class="desc">${data.weather[0].main}</p>
                    </div>
                    <div class="saved-city-action">
                        <h3 style="font-size:1.5rem; text-transform:uppercase; font-weight:bold;">${data.name}</h3>
                        <div style="display:flex; gap:10px; justify-content:flex-end; margin-top:15px;">
                            <button class="btn-set-favorite" style="background:rgba(0,0,0,0.3); padding:5px 10px; border-radius:8px; color:white;">
                                ${starIcon} <span style="font-size:0.75rem; margin-left:5px;">${favText}</span>
                            </button>
                            <button class="btn-delete" style="background:rgba(255,0,0,0.2); padding:5px 10px; border-radius:8px; color:white;">
                                <i class="fa-solid fa-trash"></i>
                            </button>
                        </div>
                    </div>
                </div>`;
            $(cardHtml).insertBefore('#btn-add-city');
        });
    });
}

$('#saved-cities-container').on('click', '.btn-set-favorite', function(e) {
    e.stopPropagation();
    const cityName = $(this).closest('.saved-city-card').data('city');
    localStorage.setItem('weather_favoriteCity', cityName);
    favoriteCity = cityName;
    renderSavedCities(); 
    alert(`${cityName} sekarang menjadi kota default di Dashboard Utama!`);
});

$('#saved-cities-container').on('click', '.saved-city-card', function(e) {
    if($(e.target).closest('.btn-delete').length || $(e.target).closest('.btn-set-favorite').length) return;
    localStorage.setItem('weather_tempSearch', $(this).data('city'));
    window.location.href = 'index.html';
});

$('#saved-cities-container').on('click', '.btn-delete', function(e) {
    e.stopPropagation(); let cityCard = $(this).closest('.saved-city-card');
    savedCities = savedCities.filter(c => c !== cityCard.data('city'));
    localStorage.setItem('weather_savedCities', JSON.stringify(savedCities));
    cityCard.fadeOut(300, function() { $(this).remove(); });
});

// AJAX & DOM Manipulation (LEAFLET MAP)
function initMap() {
    map = L.map('map', { zoomControl: false }).setView([-2.5489, 118.0149], 5);
    L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', { attribution: '&copy; OpenStreetMap' }).addTo(map);
    L.control.zoom({ position: 'topright' }).addTo(map);

    mapRegions.forEach(city => {
        $.ajax({ 
            url: `https://api.openweathermap.org/data/2.5/weather?q=${city}&appid=${API_KEY}&units=metric`, 
            method: 'GET', dataType: 'json'
        }).done(function(data) {
            const lat = data.coord.lat; const lon = data.coord.lon;
            const temp = Math.round(data.main.temp);

            const customIcon = L.divIcon({
                className: 'custom-weather-marker',
                // Ikon bawaan ditambahkan ke marker peta
                html: `<div style="background-color:var(--card); color:var(--white); padding:2px 8px; border-radius:12px; display:flex; align-items:center; box-shadow:0 4px 6px rgba(0,0,0,0.3); border:2px solid var(--white); font-size:0.9rem; white-space:nowrap; gap:5px;">
                            ${getOwmIcon(data.weather[0].icon)} <span style="font-weight:bold;">${temp}°</span>
                       </div>`,
                iconSize: [80, 40], iconAnchor: [40, 20], popupAnchor: [0, -20]
            });

            const popupHtml = `
                <div style="padding:1rem;">
                    <h3 style="font-weight:bold; font-size:1.1rem; color:var(--dark); margin-bottom:5px;">${data.name}</h3>
                    <p style="font-size:0.75rem; color:var(--gray); margin-bottom:15px;">Data Peta Global</p>
                    <div style="background:var(--yellow); border-radius:12px; padding:12px;">
                        <div style="background:var(--white); border-radius:8px; padding:8px; margin-bottom:10px; text-align:center; display:flex; align-items:center; justify-content:center; gap:5px;">
                            ${getOwmIcon(data.weather[0].icon)} 
                            <span style="font-weight:bold; color:var(--dark); text-transform:capitalize;">${data.weather[0].main}</span>
                        </div>
                    </div>
                </div>`;

            L.marker([lat, lon], { icon: customIcon }).addTo(map).bindPopup(popupHtml, { minWidth: 200 });
        }).fail(function() { console.log(`Radar gagal memuat cuaca untuk: ${city}`); });
    });

    map.on('click', function(e) {
        $.ajax({ url: `https://api.openweathermap.org/data/2.5/weather?lat=${e.latlng.lat}&lon=${e.latlng.lng}&appid=${API_KEY}&units=metric`, method: 'GET' })
        .done(function(data) { 
            const lat = data.coord.lat; const lon = data.coord.lon;
            const temp = Math.round(data.main.temp);
            const customIcon = L.divIcon({
                className: 'custom-weather-marker',
                html: `<div style="background-color:#121e31; color:white; padding:4px 10px; border-radius:10px; display:flex; align-items:center; box-shadow:0 4px 6px rgba(0,0,0,0.3); border:1px solid white; font-size:11px; gap:5px;">
                            ${getOwmIcon(data.weather[0].icon)}
                            <span style="font-weight:bold;">${data.name || 'Terpilih'}</span> ${temp}°
                       </div>`,
                iconSize: [120, 40], iconAnchor: [60, 20]
            });
            const popupHtml = `<div style="padding:0.8rem;"><h3 style="font-weight:bold; color:#0c1627;">${data.name || 'Koordinat Terpilih'}</h3><p style="font-size:11px; color:#6b7280; margin-bottom:10px;">Radar Cuaca Leaflet</p><div style="background:#f4d150; border-radius:10px; padding:10px; color:#0c1627;"><div style="background:#fff; border-radius:6px; padding:5px; text-align:center; margin-bottom:8px; font-weight:bold; display:flex; justify-content:center; align-items:center;">${getOwmIcon(data.weather[0].icon)} ${data.weather[0].main}</div><div style="font-size:12px;"><div><i class="fa-solid fa-droplet"></i> Hum: <b>${data.main.humidity}%</b></div><div><i class="fa-solid fa-wind"></i> Wind: <b>${Math.round(data.wind.speed * 3.6)} km/h</b></div></div></div></div>`;
            L.marker([lat, lon], { icon: customIcon }).addTo(map).bindPopup(popupHtml, { minWidth: 180 }).openPopup();
        });
    });
}