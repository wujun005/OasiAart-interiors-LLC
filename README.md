# HourX Home Service

## 上线前回归

在本目录执行 `npm run test:release`，联跑服务端、Web/H5、客户端 App 和供应商 App。查看[运行说明](tests/release/README.md)和[中文业务用例](tests/release/cases.md)。完成后打开 `output/release-regression/latest/index.html`。

## Google Maps address search

Address management and checkout use Google Maps/Places when a browser key is
configured. Copy `.env.example` to the environment file used for deployment and
set `VITE_GOOGLE_MAPS_API_KEY`.

Enable **Maps JavaScript API**, **Places API (New)**, and **Geocoding API** for
the key, then restrict it to the site's HTTP referrers and those three APIs.
The Maps API displays the map, Places powers search suggestions, and Geocoding
turns map clicks or drags into form-ready addresses. Without a key, address
forms remain usable through current-location lookup and manual entry.
