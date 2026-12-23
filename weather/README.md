# Weather

The week's forecast for any place, from [Open-Meteo](https://open-meteo.com) (free, no key).
Installed for every new account; remove it like any plug-in.

    tb1 c $weather_forecast[place="New York"]{date,summary,high,low,rain}

The place comes from the reference's filter, or the `place` setting. Place names are sent to
Open-Meteo's geocoding service; nothing else leaves the server.
