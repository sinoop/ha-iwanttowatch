# iWantToWatch for Home Assistant

[![hacs_badge](https://img.shields.io/badge/HACS-Custom-41BDF5.svg)](https://github.com/hacs/integration)

Home Assistant custom integration for [iWantToWatch](https://github.com/sinoop/iwanttowatch), exposing your high-match movie recommendations and shortlisted films as sensors for dashboards and automations.

## Features

- **UI Configuration (Config Flow & Options Flow)** — no YAML required.
- **iWantToWatch Sidebar Tab** — built-in Home Assistant sidebar panel (mobile & desktop) with:
  - **Top 50 Matches** with quick filters (*All*, *On Jellyfin*, *Streaming*, *Min Match %*)
  - **Shortlist** viewing and one-click add/remove
  - **Movie Search** (by title and optional year)
  - **Ask AI** natural-language recommendations
  - **Movie Details popup** (genres, runtime, cast/director, movie series, remakes, match reasons, Radarr & streaming status)
  - **Mark Watched / Rate** (`Loved` — rewatch anytime, `Liked` — watch once more, `Okay` — one-time watch, `Didn’t like`, `Watched`) and **Request to Radarr** directly from any card or modal
- **Two Sensors per Account:**
  - `sensor.iwanttowatch_<user>_recommendations`: Count of high-match recommendations, with full movie details in `movies` and top-pick convenience attributes (`top_title`, `top_year`, `top_match`, `top_imdb_rating`, `top_poster_url`, `top_in_jellyfin`, `top_streaming_services`).
  - `sensor.iwanttowatch_<user>_shortlist`: Count of shortlisted movies with the same rich attributes.
- **Per-user or default admin polling** via `GET /api/v1/integrations/home-assistant`.

## Prerequisites

- A running [iWantToWatch](https://github.com/sinoop/iwanttowatch) instance with `/api/v1/integrations/home-assistant`.
- A Home Assistant key from iWantToWatch: **Settings → Integrations → Home Assistant → Create key** (admin only). iWantToWatch shows it once.

> Earlier versions of iWantToWatch accepted the MCP key here. Newer servers accept only the Home Assistant key, so if your sensors stop updating after a server update, create a Home Assistant key, remove the integration, and add it again with the new key.

## Installation via HACS (Custom Repository)

1. Open **HACS → Integrations** in Home Assistant.
2. Click the **⋮** menu (top right) and select **Custom repositories**.
3. Add `https://github.com/sinoop/ha-iwanttowatch` with category **Integration**.
4. Search for **iWantToWatch** in HACS, click **Download**, and restart Home Assistant.
5. Go to **Settings → Devices & Services → Add Integration**, search for **iWantToWatch**, and enter:
   - **Server URL** (e.g., `http://192.168.1.50:8000`)
   - **API Key**
   - **Username** (optional; defaults to the server's primary admin user)
   - **Max movies per list** (`1–50`, default `10`)
   - **Minimum match %** (`0–100`, default `75`)
   - **Update interval** in minutes (`1–1440`, default `30`)

## Example Dashboard Card (Markdown)

```yaml
type: markdown
title: Tonight's Movie Picks
content: >
  {% for m in state_attr('sensor.iwanttowatch_default_recommendations', 'movies')[:5] %}
  - **{{ m.title }}** ({{ m.year }}) — {{ m.match }}% match{% if m.imdb_rating %} · IMDb {{ m.imdb_rating }}{% endif %}{% if m.in_jellyfin %} · *On Jellyfin*{% elif m.streaming_services %} · {{ m.streaming_services | join(', ') }}{% endif %}
  {% endfor %}
```
