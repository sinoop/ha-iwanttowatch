const SIDEBAR_COLLAPSED_KEY = "iwanttowatch.ha-sidebar-collapsed";
const TMDB_POSTER = "https://image.tmdb.org/t/p/w342";
const TMDB_BACKDROP = "https://image.tmdb.org/t/p/w780";
const TMDB_PROFILE = "https://image.tmdb.org/t/p/w185";
const TMDB_PROFILE_LARGE = "https://image.tmdb.org/t/p/h632";

const LOGO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="32" height="32" aria-hidden="true">
  <defs>
    <linearGradient id="iwGold" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#fde047"/>
      <stop offset="50%" stop-color="#f5a524"/>
      <stop offset="100%" stop-color="#d97706"/>
    </linearGradient>
    <linearGradient id="iwSlate" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#141c2c"/>
      <stop offset="100%" stop-color="#0a0f18"/>
    </linearGradient>
    <clipPath id="iwTop"><rect x="9" y="14" width="46" height="8.5" rx="3"/></clipPath>
    <clipPath id="iwMid"><rect x="9" y="24.5" width="46" height="8" rx="2.5"/></clipPath>
  </defs>
  <rect x="9" y="33" width="46" height="24" rx="4" fill="url(#iwSlate)" stroke="url(#iwGold)" stroke-width="3"/>
  <line x1="14" y1="38" x2="25" y2="38" stroke="#f5a524" stroke-opacity="0.75" stroke-width="1.4" stroke-linecap="round"/>
  <line x1="14" y1="43" x2="23" y2="43" stroke="#f5a524" stroke-opacity="0.75" stroke-width="1.4" stroke-linecap="round"/>
  <line x1="14" y1="48" x2="26" y2="48" stroke="#f5a524" stroke-opacity="0.75" stroke-width="1.4" stroke-linecap="round"/>
  <circle cx="39" cy="45" r="9" fill="#0b1120" stroke="url(#iwGold)" stroke-width="2"/>
  <path d="M 37 41 L 43.5 45 L 37 49 Z" fill="url(#iwGold)"/>
  <path d="M 48 37.5 L 48.8 39.2 L 50.7 39.4 L 49.3 40.7 L 49.7 42.5 L 48 41.5 L 46.3 42.5 L 46.7 40.7 L 45.3 39.4 L 47.2 39.2 Z" fill="#fde047"/>
  <g clip-path="url(#iwMid)">
    <rect x="9" y="24.5" width="46" height="8" fill="#0b1120"/>
    <polygon points="9,24.5 15,24.5 7,33 1,33" fill="#f5a524"/>
    <polygon points="20,24.5 26,24.5 18,33 12,33" fill="#f5a524"/>
    <polygon points="31,24.5 37,24.5 29,33 23,33" fill="#f5a524"/>
    <polygon points="42,24.5 48,24.5 40,33 34,33" fill="#f5a524"/>
    <polygon points="53,24.5 55,24.5 51,33 45,33" fill="#f5a524"/>
  </g>
  <rect x="9" y="24.5" width="46" height="8" rx="2.5" fill="none" stroke="url(#iwGold)" stroke-width="2.6"/>
  <g transform="rotate(-15 10 24.5)">
    <g clip-path="url(#iwTop)">
      <rect x="9" y="14" width="46" height="8.5" fill="#0b1120"/>
      <polygon points="12,14 18,14 10,23 4,23" fill="#f5a524"/>
      <polygon points="23,14 29,14 21,23 15,23" fill="#f5a524"/>
      <polygon points="34,14 40,14 32,23 26,23" fill="#f5a524"/>
      <polygon points="45,14 51,14 43,23 37,23" fill="#f5a524"/>
    </g>
    <rect x="9" y="14" width="46" height="8.5" rx="3" fill="none" stroke="url(#iwGold)" stroke-width="2.8"/>
  </g>
  <circle cx="11.5" cy="24.5" r="2.8" fill="#fde047" stroke="#0b1120" stroke-width="1"/>
</svg>`;

const RECEPTION_META = {
  acclaimed: { pill: "Acclaimed", heading: "Widely Acclaimed", cls: "rec-acclaimed" },
  mostly_positive: { pill: "Well-liked", heading: "Mostly Positive", cls: "rec-positive" },
  mixed: { pill: "Mixed", heading: "Mixed Reception", cls: "rec-mixed" },
  divisive: { pill: "Divisive", heading: "Divisive", cls: "rec-divisive" },
  mostly_negative: { pill: "Panned", heading: "Mostly Negative", cls: "rec-negative" },
};

const LANG_NAMES = typeof Intl !== "undefined" && Intl.DisplayNames
  ? new Intl.DisplayNames(["en"], { type: "language" })
  : null;

function formatLanguage(code) {
  if (!code) return "";
  try {
    return LANG_NAMES ? LANG_NAMES.of(code) || code.toUpperCase() : code.toUpperCase();
  } catch {
    return code.toUpperCase();
  }
}

function trailerInfo(film) {
  if (film?.trailer_url) {
    return { url: film.trailer_url, direct: true };
  }
  const q = [film?.title, film?.year, "trailer"].filter(Boolean).join(" ");
  return {
    url: `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`,
    direct: false,
  };
}

class IWantToWatchPanel extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._hass = null;
    this._narrow = false;
    this._initialized = false;
    this._tab = "top"; // "top" | "shortlist" | "search" | "ask"
    this._entries = [];
    this._entryId = null;
    this._feed = null;

    // Sidebar state (mirrors web Shell)
    this._sidebarCollapsed = false;
    try {
      this._sidebarCollapsed = localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === "1";
    } catch {
      this._sidebarCollapsed = false;
    }
    this._drawerOpen = false;

    // Filters for Top 50
    this._filterAvail = "all"; // "all" | "jellyfin" | "streaming"
    this._filterMinMatch = 0;

    // Search & Ask AI
    this._searchResults = [];
    this._searchQuery = "";
    this._searchYear = "";
    this._askQuery = "";
    this._askAvailableOnly = false;
    this._askResults = [];
    this._askConsidered = null;

    // Movie detail modal state
    this._detail = null;
    this._detailLoading = false;
    this._detailTab = "details"; // "details" | "cast" | "series" | "remakes" | "reception" | "watch"
    this._series = null;
    this._seriesLoading = false;
    this._remakes = null;
    this._remakesLoading = false;
    this._receptionBusy = false;

    // Person detail modal & photo lightbox & back stack
    this._person = null;
    this._personLoading = false;
    this._personBioExpanded = false;
    this._personRoleFilter = "all"; // "all" | "acting" | "directing"
    this._lightbox = null; // { id, name, role, profile_path }
    this._modalStack = []; // [{ type: 'title', id } | { type: 'person', id }]

    // Busy / UI state
    this._loading = false;
    this._searching = false;
    this._asking = false;
    this._error = null;
    this._toast = null;
    this._radarrBusy = new Set();
    this._radarrStatus = new Map();
    this._shortlistBusy = new Set();
    this._reactionBusy = new Set();

    // Multi-select state (main list & person filmography)
    this._selecting = false;
    this._selected = new Set();
    this._lastSelectedId = null;
    this._bulkRateOpen = false;
    this._bulkBusy = false;
    this._declutterMarked = new Set();
    this._personSelecting = false;
    this._personSelected = new Set();
    this._personLastSelectedId = null;
    this._personBulkRateOpen = false;

    this._onKeyDown = (e) => {
      if (e.key !== "Escape") return;
      if (this._lightbox) {
        this._lightbox = null;
        this._render();
      } else if (this._person) {
        if (this._personSelecting) {
          this._exitSelectMode("person");
        } else {
          this._closeTopModal();
        }
      } else if (this._detail) {
        this._closeTopModal();
      } else if (this._drawerOpen) {
        this._drawerOpen = false;
        this._render();
      } else if (this._selecting) {
        this._exitSelectMode("main");
      }
    };
  }

  connectedCallback() {
    window.addEventListener("keydown", this._onKeyDown);
  }

  disconnectedCallback() {
    window.removeEventListener("keydown", this._onKeyDown);
  }

  set hass(hass) {
    const first = !this._hass;
    this._hass = hass;
    if (first && hass) {
      this._init();
    }
  }

  set narrow(narrow) {
    this._narrow = Boolean(narrow);
    this._render();
  }

  _setSidebarCollapsed(next) {
    this._sidebarCollapsed = next;
    try {
      localStorage.setItem(SIDEBAR_COLLAPSED_KEY, next ? "1" : "0");
    } catch {
      // ignore storage errors
    }
    this._render();
  }

  async _init() {
    if (this._initialized) return;
    this._initialized = true;
    await this._loadEntries();
    await this._loadFeed();
  }

  async _loadEntries() {
    try {
      const res = await this._hass.callWS({ type: "iwanttowatch/entries" });
      this._entries = res?.entries || [];
      if (!this._entryId && this._entries.length > 0) {
        this._entryId = this._entries[0].entry_id;
      }
    } catch (err) {
      this._error = err?.message || "Failed to load iWantToWatch accounts";
    }
  }

  async _loadFeed() {
    this._loading = true;
    this._error = null;
    this._render();
    try {
      const msg = { type: "iwanttowatch/feed", limit: 50, min_match: 0 };
      if (this._entryId) msg.entry_id = this._entryId;
      this._feed = await this._hass.callWS(msg);
    } catch (err) {
      this._error = err?.message || "Failed to load iWantToWatch feed";
    } finally {
      this._loading = false;
      this._render();
    }
  }

  async _runSearch() {
    const q = this._searchQuery.trim();
    if (!q) return;
    this._searching = true;
    this._error = null;
    this._render();
    try {
      const msg = { type: "iwanttowatch/search", query: q };
      if (this._entryId) msg.entry_id = this._entryId;
      const y = parseInt(this._searchYear.trim(), 10);
      if (!Number.isNaN(y) && y > 1880 && y < 2100) msg.year = y;
      const res = await this._hass.callWS(msg);
      this._searchResults = res?.results || [];
    } catch (err) {
      this._error = err?.message || "Search failed";
    } finally {
      this._searching = false;
      this._render();
    }
  }

  async _runAsk() {
    const text = this._askQuery.trim();
    if (!text) return;
    this._asking = true;
    this._error = null;
    this._render();
    try {
      const msg = {
        type: "iwanttowatch/ask",
        text,
        available_only: this._askAvailableOnly,
      };
      if (this._entryId) msg.entry_id = this._entryId;
      const res = await this._hass.callWS(msg);
      this._askResults = res?.picks || [];
      this._askConsidered = res?.considered ?? null;
    } catch (err) {
      this._error = err?.message || "Ask AI failed";
    } finally {
      this._asking = false;
      this._render();
    }
  }

  _pushCurrentToStack() {
    if (this._person && this._person.id) {
      this._modalStack.push({ type: "person", id: this._person.id });
    } else if (this._detail && this._detail.tmdb_id) {
      this._modalStack.push({ type: "title", id: this._detail.tmdb_id });
    }
  }

  _closeTopModal() {
    this._lightbox = null;
    this._detail = null;
    this._detailLoading = false;
    this._series = null;
    this._seriesLoading = false;
    this._remakes = null;
    this._person = null;
    this._personLoading = false;
    this._modalStack = [];
    this._render();
  }

  async _goBackModal() {
    const prev = this._modalStack.pop();
    if (!prev) {
      this._closeTopModal();
      return;
    }
    if (prev.type === "person") {
      await this._openPerson(prev.id, { pushHistory: false });
    } else {
      await this._openDetail(prev.id, { pushHistory: false });
    }
  }

  async _openDetail(tmdbId, { pushHistory = false } = {}) {
    if (pushHistory) this._pushCurrentToStack();
    else if (!this._detail && !this._person) this._modalStack = [];

    this._person = null;
    this._personLoading = false;
    this._lightbox = null;
    this._detailLoading = true;
    this._detailTab = "details";
    this._series = null;
    this._seriesLoading = false;
    this._remakes = null;
    this._remakesLoading = true;
    this._detail = { tmdb_id: tmdbId };
    this._render();

    try {
      const msg = { type: "iwanttowatch/title_detail", tmdb_id: tmdbId };
      if (this._entryId) msg.entry_id = this._entryId;
      this._detail = await this._hass.callWS(msg);
      if (this._detail?.collection) {
        this._loadSeries(tmdbId);
      }
      this._loadRemakes(tmdbId);
    } catch (err) {
      this._detail = null;
      this._showToast(err?.message || "Failed to load movie details", true);
    } finally {
      this._detailLoading = false;
      this._render();
    }
  }

  async _loadSeries(tmdbId) {
    this._seriesLoading = true;
    this._render();
    try {
      const msg = { type: "iwanttowatch/title_series", tmdb_id: tmdbId };
      if (this._entryId) msg.entry_id = this._entryId;
      const res = await this._hass.callWS(msg);
      if (this._detail && this._detail.tmdb_id === tmdbId) {
        this._series = res;
      }
    } catch {
      // Series endpoint may not exist on older servers; fail silently.
      if (this._detail && this._detail.tmdb_id === tmdbId) {
        this._series = { parts: [] };
      }
    } finally {
      this._seriesLoading = false;
      this._render();
    }
  }

  async _loadRemakes(tmdbId) {
    this._remakesLoading = true;
    try {
      const msg = { type: "iwanttowatch/title_remakes", tmdb_id: tmdbId };
      if (this._entryId) msg.entry_id = this._entryId;
      const res = await this._hass.callWS(msg);
      if (this._detail && this._detail.tmdb_id === tmdbId) {
        this._remakes = res;
      }
    } catch {
      // Remakes endpoint may not exist on older servers; fail silently.
      if (this._detail && this._detail.tmdb_id === tmdbId) {
        this._remakes = { originals: [], remakes: [], suggested_by_ai: false };
      }
    } finally {
      this._remakesLoading = false;
      this._render();
    }
  }

  async _generateReception(tmdbId, force = false) {
    this._receptionBusy = true;
    this._render();
    try {
      const msg = { type: "iwanttowatch/title_reception", tmdb_id: tmdbId, force };
      if (this._entryId) msg.entry_id = this._entryId;
      const updated = await this._hass.callWS(msg);
      if (this._detail && this._detail.tmdb_id === tmdbId) {
        this._detail = updated;
      }
    } catch (err) {
      this._showToast(err?.message || "Failed to generate audience summary", true);
    } finally {
      this._receptionBusy = false;
      this._render();
    }
  }

  async _openPerson(personId, { pushHistory = true } = {}) {
    if (pushHistory) this._pushCurrentToStack();
    this._detail = null;
    this._detailLoading = false;
    this._lightbox = null;
    this._personLoading = true;
    this._personBioExpanded = false;
    this._personRoleFilter = "all";
    this._person = { id: personId };
    this._render();

    try {
      const msg = { type: "iwanttowatch/person_detail", person_id: personId };
      if (this._entryId) msg.entry_id = this._entryId;
      this._person = await this._hass.callWS(msg);
    } catch (err) {
      this._person = null;
      this._showToast(err?.message || "Failed to load person details", true);
    } finally {
      this._personLoading = false;
      this._render();
    }
  }

  async _toggleShortlist(tmdbId, currentlyInShortlist) {
    this._shortlistBusy.add(tmdbId);
    this._render();
    try {
      const msg = {
        type: "iwanttowatch/shortlist",
        tmdb_id: tmdbId,
        add: !currentlyInShortlist,
      };
      if (this._entryId) msg.entry_id = this._entryId;
      await this._hass.callWS(msg);
      this._showToast(currentlyInShortlist ? "Removed from shortlist" : "Added to shortlist");
      this._searchResults = this._searchResults.map((m) =>
        m.tmdb_id === tmdbId ? { ...m, in_shortlist: !currentlyInShortlist } : m
      );
      this._askResults = this._askResults.map((m) =>
        m.tmdb_id === tmdbId ? { ...m, in_shortlist: !currentlyInShortlist } : m
      );
      if (this._detail && this._detail.tmdb_id === tmdbId) {
        this._detail = { ...this._detail, shortlisted: !currentlyInShortlist };
      }
      await this._loadFeed();
    } catch (err) {
      this._showToast(err?.message || "Shortlist update failed", true);
    } finally {
      this._shortlistBusy.delete(tmdbId);
      this._render();
    }
  }

  async _setReaction(tmdbId, reaction, watched = true) {
    this._reactionBusy.add(tmdbId);
    this._render();
    try {
      const msg = {
        type: "iwanttowatch/reaction",
        tmdb_id: tmdbId,
        reaction,
        watched,
      };
      if (this._entryId) msg.entry_id = this._entryId;
      await this._hass.callWS(msg);
      const label =
        reaction === "loved"
          ? "Marked Rewatch anytime"
          : reaction === "liked"
            ? "Marked Watch once more"
            : reaction === "okay"
              ? "Marked One-time watch"
              : reaction === "disliked"
                ? "Marked Didn’t like"
                : watched
                  ? "Marked Watched"
                  : "Cleared rating";
      this._showToast(label);
      if (this._detail && this._detail.tmdb_id === tmdbId) {
        const dmsg = { type: "iwanttowatch/title_detail", tmdb_id: tmdbId };
        if (this._entryId) dmsg.entry_id = this._entryId;
        this._detail = await this._hass.callWS(dmsg);
      }
      await this._loadFeed();
    } catch (err) {
      this._showToast(err?.message || "Failed to update rating", true);
    } finally {
      this._reactionBusy.delete(tmdbId);
      this._render();
    }
  }

  async _requestRadarr(tmdbId) {
    this._radarrBusy.add(tmdbId);
    this._render();
    try {
      const msg = { type: "iwanttowatch/radarr_request", tmdb_id: tmdbId };
      if (this._entryId) msg.entry_id = this._entryId;
      const status = await this._hass.callWS(msg);
      this._radarrStatus.set(tmdbId, status);
      if (this._detail && this._detail.tmdb_id === tmdbId) {
        this._detail = { ...this._detail, radarr: status };
      }
      this._showToast(`Queued in Radarr (${status?.status || "requested"})`);
    } catch (err) {
      this._showToast(err?.message || "Radarr request failed", true);
    } finally {
      this._radarrBusy.delete(tmdbId);
      this._render();
    }
  }

  _showToast(text, isError = false) {
    this._toast = { text, isError };
    this._render();
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => {
      this._toast = null;
      this._render();
    }, 3200);
  }

  _esc(val) {
    return String(val ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#39;");
  }

  _matchColor(match) {
    if (match >= 85) return "#34d399"; // emerald-400
    if (match >= 70) return "#f5a524"; // accent
    return "#94a3b8"; // slate-400
  }

  _renderMatchRing(match, size = 38) {
    if (match == null) return "";
    const clamped = Math.max(0, Math.min(100, Math.round(match)));
    const r = (size - 4) / 2;
    const c = 2 * Math.PI * r;
    const offset = c * (1 - clamped / 100);
    const color = this._matchColor(clamped);
    const fontSize = Math.round(size * 0.29);
    return `
      <div class="match-ring" style="width:${size}px;height:${size}px;" title="${clamped}% taste match">
        <svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
          <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="rgba(11,13,18,0.82)" stroke="rgba(255,255,255,0.12)" stroke-width="2.5"/>
          <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${color}" stroke-width="2.5" stroke-linecap="round"
            stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${offset.toFixed(1)}"
            transform="rotate(-90 ${size / 2} ${size / 2})"/>
        </svg>
        <span style="font-size:${fontSize}px;">${clamped}<small>%</small></span>
      </div>
    `;
  }

  _filteredTopMovies() {
    const all = this._feed?.high_rated_recommendations || [];
    return all.filter((m) => {
      if (this._filterMinMatch > 0 && (m.match == null || m.match < this._filterMinMatch)) {
        return false;
      }
      if (this._filterAvail === "jellyfin" && !m.in_jellyfin) return false;
      if (this._filterAvail === "streaming" && !(m.streaming_services?.length > 0)) return false;
      return true;
    });
  }

  async _loadDeclutterMarked() {
    try {
      const msg = { type: "iwanttowatch/declutter_marked" };
      if (this._entryId) msg.entry_id = this._entryId;
      const res = await this._hass.callWS(msg);
      this._declutterMarked = new Set(res?.tmdb_ids || []);
      this._render();
    } catch {
      // Ignore if server doesn't expose declutter/marked yet
    }
  }

  _toggleSelectMode(scope = "main") {
    if (scope === "person") {
      this._personSelecting = !this._personSelecting;
      this._personSelected = new Set();
      this._personLastSelectedId = null;
      this._personBulkRateOpen = false;
      if (this._personSelecting) this._loadDeclutterMarked();
    } else {
      this._selecting = !this._selecting;
      this._selected = new Set();
      this._lastSelectedId = null;
      this._bulkRateOpen = false;
      if (this._selecting) this._loadDeclutterMarked();
    }
    this._render();
  }

  _exitSelectMode(scope = "main") {
    if (scope === "person") {
      this._personSelecting = false;
      this._personSelected = new Set();
      this._personLastSelectedId = null;
      this._personBulkRateOpen = false;
    } else {
      this._selecting = false;
      this._selected = new Set();
      this._lastSelectedId = null;
      this._bulkRateOpen = false;
    }
    this._render();
  }

  _clearSelection(scope = "main") {
    if (scope === "person") {
      this._personSelected = new Set();
      this._personLastSelectedId = null;
      this._personBulkRateOpen = false;
    } else {
      this._selected = new Set();
      this._lastSelectedId = null;
      this._bulkRateOpen = false;
    }
    this._render();
  }

  _toggleSelectItem(tmdbId, visibleIds, shiftKey = false, scope = "main") {
    const selected = scope === "person" ? this._personSelected : this._selected;
    const lastId = scope === "person" ? this._personLastSelectedId : this._lastSelectedId;
    if (shiftKey && lastId != null) {
      const startIdx = visibleIds.indexOf(lastId);
      const endIdx = visibleIds.indexOf(tmdbId);
      if (startIdx !== -1 && endIdx !== -1) {
        const [lo, hi] = startIdx < endIdx ? [startIdx, endIdx] : [endIdx, startIdx];
        const shouldSelect = !selected.has(tmdbId);
        for (let i = lo; i <= hi; i += 1) {
          if (shouldSelect) selected.add(visibleIds[i]);
          else selected.delete(visibleIds[i]);
        }
      } else if (selected.has(tmdbId)) {
        selected.delete(tmdbId);
      } else {
        selected.add(tmdbId);
      }
    } else if (selected.has(tmdbId)) {
      selected.delete(tmdbId);
    } else {
      selected.add(tmdbId);
    }
    if (scope === "person") this._personLastSelectedId = tmdbId;
    else this._lastSelectedId = tmdbId;
    this._render();
  }

  _toggleSelectAll(visibleIds, scope = "main") {
    const selected = scope === "person" ? this._personSelected : this._selected;
    const allSelected = visibleIds.length > 0 && visibleIds.every((id) => selected.has(id));
    if (allSelected) {
      for (const id of visibleIds) selected.delete(id);
    } else {
      for (const id of visibleIds) selected.add(id);
    }
    this._render();
  }

  async _runBatchReaction(reaction, scope = "main") {
    const ids = Array.from(scope === "person" ? this._personSelected : this._selected);
    if (ids.length === 0 || this._bulkBusy) return;
    this._bulkBusy = true;
    this._bulkRateOpen = false;
    this._personBulkRateOpen = false;
    this._render();
    try {
      const msg = { type: "iwanttowatch/batch_reaction", tmdb_ids: ids, reaction, watched: true };
      if (this._entryId) msg.entry_id = this._entryId;
      const res = await this._hass.callWS(msg);
      const labels = {
        loved: "Rewatch anytime",
        liked: "Watch once more",
        okay: "One-time watch",
        disliked: "Didn't like",
      };
      const n = res?.updated_count ?? ids.length;
      const failed = res?.failed_count ?? 0;
      this._showToast(
        failed > 0
          ? `Rated ${n} film${n === 1 ? "" : "s"} as ${labels[reaction] || reaction} (${failed} failed)`
          : `Rated ${n} film${n === 1 ? "" : "s"} as ${labels[reaction] || reaction}`,
        failed > 0
      );
      this._clearSelection(scope);
      await this._loadFeed();
    } catch (err) {
      this._showToast(err?.message || "Failed to rate selected films", true);
    } finally {
      this._bulkBusy = false;
      this._render();
    }
  }

  async _runBatchShortlist(save, scope = "main") {
    const ids = Array.from(scope === "person" ? this._personSelected : this._selected);
    if (ids.length === 0 || this._bulkBusy) return;
    this._bulkBusy = true;
    this._render();
    try {
      const msg = { type: "iwanttowatch/batch_shortlist", tmdb_ids: ids, save, scope: "user" };
      if (this._entryId) msg.entry_id = this._entryId;
      const res = await this._hass.callWS(msg);
      const n = res?.updated_count ?? ids.length;
      const failed = res?.failed_count ?? 0;
      const idSet = new Set(ids);
      for (const arr of [this._searchResults, this._askResults]) {
        for (const item of arr) {
          if (idSet.has(item.tmdb_id)) item.in_shortlist = save;
        }
      }
      this._showToast(
        `${save ? "Added" : "Removed"} ${n} film${n === 1 ? "" : "s"} ${save ? "to" : "from"} shortlist${failed > 0 ? ` (${failed} failed)` : ""}`,
        failed > 0
      );
      this._clearSelection(scope);
      await this._loadFeed();
    } catch (err) {
      this._showToast(err?.message || "Failed to update shortlist", true);
    } finally {
      this._bulkBusy = false;
      this._render();
    }
  }

  async _runBatchMarkDeclutter(marked, scope = "main") {
    const ids = Array.from(scope === "person" ? this._personSelected : this._selected);
    if (ids.length === 0 || this._bulkBusy) return;
    this._bulkBusy = true;
    this._render();
    try {
      const msg = { type: "iwanttowatch/batch_mark_declutter", tmdb_ids: ids, marked };
      if (this._entryId) msg.entry_id = this._entryId;
      const res = await this._hass.callWS(msg);
      this._declutterMarked = new Set(res?.tmdb_ids || []);
      const n = ids.length;
      this._showToast(
        marked
          ? `Marked ${n} film${n === 1 ? "" : "s"} for deletion in Declutter`
          : `Unmarked ${n} film${n === 1 ? "" : "s"} for deletion`
      );
      this._clearSelection(scope);
    } catch (err) {
      this._showToast(err?.message || "Failed to mark for deletion", true);
    } finally {
      this._bulkBusy = false;
      this._render();
    }
  }

  async _runBatchRadarr(scope = "main") {
    const ids = Array.from(scope === "person" ? this._personSelected : this._selected);
    if (ids.length === 0 || this._bulkBusy) return;
    this._bulkBusy = true;
    this._render();
    try {
      const msg = { type: "iwanttowatch/batch_radarr", tmdb_ids: ids };
      if (this._entryId) msg.entry_id = this._entryId;
      const res = await this._hass.callWS(msg);
      const n = res?.queued_count ?? ids.length;
      const failed = res?.failed_count ?? 0;
      this._showToast(
        `Queued ${n} film${n === 1 ? "" : "s"} in Radarr${failed > 0 ? ` (${failed} failed)` : ""}`,
        failed > 0
      );
      this._clearSelection(scope);
    } catch (err) {
      this._showToast(err?.message || "Failed to queue in Radarr", true);
    } finally {
      this._bulkBusy = false;
      this._render();
    }
  }

  _renderSelectBtn(scope = "main") {
    const selecting = scope === "person" ? this._personSelecting : this._selecting;
    const count = (scope === "person" ? this._personSelected : this._selected).size;
    return `
      <button
        type="button"
        class="select-toggle-btn ${selecting ? "active" : ""}"
        data-action="toggle-select"
        data-scope="${scope}"
        aria-pressed="${selecting}"
        title="${selecting ? "Exit multi-select mode" : "Select multiple films for quick actions"}"
      >
        <span class="select-toggle-icon" aria-hidden="true">☑</span>
        <span>${selecting ? (count > 0 ? `Done (${count})` : "Done") : "Select"}</span>
      </button>
    `;
  }

  _renderBulkBar(scope, visibleItems) {
    const selecting = scope === "person" ? this._personSelecting : this._selecting;
    if (!selecting) return "";
    const selected = scope === "person" ? this._personSelected : this._selected;
    const rateOpen = scope === "person" ? this._personBulkRateOpen : this._bulkRateOpen;
    const selectedIds = Array.from(selected);
    const count = selectedIds.length;
    const visibleIds = visibleItems.map((m) => m.tmdb_id);
    const allVisibleSelected = visibleIds.length > 0 && visibleIds.every((id) => selected.has(id));
    const allShortlisted =
      scope === "main" &&
      count > 0 &&
      selectedIds.every((id) => visibleItems.find((m) => m.tmdb_id === id)?.in_shortlist);
    const allMarked = count > 0 && selectedIds.every((id) => this._declutterMarked.has(id));
    const radarrConfigured = Boolean(this._feed?.radarr_configured);
    const disabled = count === 0 || this._bulkBusy ? "disabled" : "";

    return `
      <div class="bulk-bar-wrap ${scope === "person" ? "sticky" : "fixed"}" role="region" aria-label="Bulk actions">
        ${
          rateOpen && count > 0
            ? `<div class="bulk-rate-pop">
                <span class="bulk-rate-lbl">Rate ${count} film${count === 1 ? "" : "s"}:</span>
                <button type="button" class="bulk-rate-btn loved" data-action="bulk-rate" data-reaction="loved" data-scope="${scope}" ${disabled}>♥ Rewatch anytime</button>
                <button type="button" class="bulk-rate-btn liked" data-action="bulk-rate" data-reaction="liked" data-scope="${scope}" ${disabled}>👍 Watch once more</button>
                <button type="button" class="bulk-rate-btn okay" data-action="bulk-rate" data-reaction="okay" data-scope="${scope}" ${disabled}>😐 One-time watch</button>
                <button type="button" class="bulk-rate-btn disliked" data-action="bulk-rate" data-reaction="disliked" data-scope="${scope}" ${disabled}>👎 Didn't like</button>
              </div>`
            : ""
        }
        <div class="bulk-bar">
          <div class="bulk-left">
            <span class="bulk-count">${count} selected</span>
            <button type="button" class="bulk-link" data-action="bulk-select-all" data-scope="${scope}" ${this._bulkBusy ? "disabled" : ""}>
              ${allVisibleSelected ? "Deselect all" : "Select all"}
            </button>
            ${
              count > 0
                ? `<button type="button" class="bulk-link" data-action="bulk-clear" data-scope="${scope}" ${this._bulkBusy ? "disabled" : ""}>Clear</button>`
                : ""
            }
          </div>
          <div class="bulk-actions">
            <button type="button" class="bulk-btn ${rateOpen ? "active" : ""}" data-action="bulk-rate-toggle" data-scope="${scope}" ${disabled}>
              ★ Rate
            </button>
            <button type="button" class="bulk-btn amber" data-action="bulk-shortlist" data-save="${!allShortlisted}" data-scope="${scope}" ${disabled}>
              ${allShortlisted ? "☆ Unshortlist" : "★ Shortlist"}
            </button>
            <button type="button" class="bulk-btn rose" data-action="bulk-mark" data-marked="${!allMarked}" data-scope="${scope}" ${disabled}>
              🗑 ${allMarked ? "Unmark deletion" : "Mark for deletion"}
            </button>
            ${
              radarrConfigured
                ? `<button type="button" class="bulk-btn sky" data-action="bulk-radarr" data-scope="${scope}" ${disabled}>
                    ⬇ Radarr
                  </button>`
                : ""
            }
            <button type="button" class="bulk-close" data-action="bulk-close" data-scope="${scope}" aria-label="Exit multi-select mode" title="Exit selection mode (Esc)">✕</button>
          </div>
        </div>
      </div>
    `;
  }

  _renderPosterCard(m) {
    const tid = m.tmdb_id;
    const inShortlist = Boolean(m.in_shortlist);
    const shortlistBusy = this._shortlistBusy.has(tid);
    const selecting = this._selecting;
    const isSelected = selecting && this._selected.has(tid);
    const poster = m.poster_url
      ? `<img src="${this._esc(m.poster_url)}" alt="${this._esc(m.title)}" loading="lazy" />`
      : `<div class="poster-fallback">${this._esc(m.title)}</div>`;
    const services = (m.streaming_services || []).slice(0, 2);
    const extraCount = Math.max(0, (m.streaming_services || []).length - 2);

    return `
      <article class="poster-card ${selecting ? "selecting" : ""} ${isSelected ? "selected" : ""}">
        <div
          class="poster-media"
          data-action="${selecting ? "select-card" : "detail"}"
          data-scope="main"
          data-tmdb="${tid}"
          title="${selecting ? (isSelected ? "Deselect" : "Select") : "Open"} ${this._esc(m.title)}"
        >
          ${poster}
          <div class="poster-gradient"></div>
          ${
            selecting
              ? `<span class="select-check ${isSelected ? "checked" : ""}" aria-hidden="true">${isSelected ? "✓" : ""}</span>`
              : `${m.match != null ? `<div class="poster-ring">${this._renderMatchRing(m.match, 38)}</div>` : ""}`
          }
          ${
            !selecting
              ? `<button
                  class="poster-bookmark ${inShortlist ? "saved" : ""}"
                  data-action="shortlist"
                  data-tmdb="${tid}"
                  data-in="${inShortlist}"
                  title="${inShortlist ? "Remove from shortlist" : "Add to shortlist"}"
                  ${shortlistBusy ? "disabled" : ""}
                >
                  ${shortlistBusy ? "…" : inShortlist ? "★" : "☆"}
                </button>`
              : ""
          }
          ${m.in_jellyfin ? `<span class="poster-jf-dot" title="Available on Jellyfin">JF</span>` : ""}
        </div>
        <div
          class="poster-info"
          data-action="${selecting ? "select-card" : "detail"}"
          data-scope="main"
          data-tmdb="${tid}"
        >
          <h3 class="poster-title" title="${this._esc(m.title)}">${this._esc(m.title)}</h3>
          <div class="poster-meta">
            ${m.year ? `<span>${this._esc(m.year)}</span>` : ""}
            ${m.imdb_rating != null ? `<span class="imdb-inline">★ ${Number(m.imdb_rating).toFixed(1)}</span>` : ""}
          </div>
          ${
            services.length > 0
              ? `<div class="poster-services">
                  ${services.map((s) => `<span class="mini-chip">${this._esc(s)}</span>`).join("")}
                  ${extraCount > 0 ? `<span class="mini-chip">+${extraCount}</span>` : ""}
                </div>`
              : ""
          }
          ${m.why ? `<p class="poster-why">${this._esc(m.why)}</p>` : ""}
        </div>
      </article>
    `;
  }

  _renderSidebar(isDrawer = false) {
    const allTop = this._feed?.high_rated_recommendations || [];
    const shortlisted = this._feed?.shortlisted || [];
    const version = this._feed?.server_version ? `v${this._feed.server_version}` : "";
    const entryOptions = this._entries
      .map(
        (e) =>
          `<option value="${this._esc(e.entry_id)}" ${e.entry_id === this._entryId ? "selected" : ""}>${this._esc(e.title)}</option>`
      )
      .join("");

    const navItems = [
      { id: "top", label: "Discover", sub: "Top 50 matches", count: allTop.length, icon: "✦" },
      { id: "shortlist", label: "Shortlist", sub: "Saved to watch", count: shortlisted.length, icon: "★" },
      { id: "search", label: "Search", sub: "Find any film", count: null, icon: "⌕" },
      { id: "ask", label: "Ask AI", sub: "Describe a mood", count: null, icon: "✧" },
    ];

    return `
      <div class="sidebar-inner">
        <div class="sidebar-header">
          <div class="brand-lockup" data-tab="top">
            ${LOGO_SVG}
            <div class="brand-text">
              <span class="brand-name">iWantToWatch</span>
              ${version ? `<span class="brand-ver">${this._esc(version)}</span>` : ""}
            </div>
          </div>
          <button
            class="icon-btn"
            data-action="${isDrawer ? "close-drawer" : "collapse-sidebar"}"
            title="${isDrawer ? "Close menu" : "Collapse menu"}"
            aria-label="${isDrawer ? "Close menu" : "Collapse menu"}"
          >
            ${isDrawer ? "✕" : "☰"}
          </button>
        </div>

        <nav class="sidebar-nav" aria-label="Primary">
          ${navItems
            .map(
              (item) => `
              <button class="nav-row ${this._tab === item.id ? "active" : ""}" data-tab="${item.id}">
                <span class="nav-icon">${item.icon}</span>
                <span class="nav-labels">
                  <span class="nav-title">${item.label}</span>
                  <span class="nav-sub">${item.sub}</span>
                </span>
                ${item.count != null ? `<span class="nav-count">${item.count}</span>` : ""}
              </button>
            `
            )
            .join("")}
        </nav>

        <div class="sidebar-footer">
          ${
            this._feed?.user
              ? `<div class="profile-row">
                  <span class="profile-avatar">${this._esc(this._feed.user.slice(0, 1).toUpperCase())}</span>
                  <div class="profile-meta">
                    <span class="profile-name">${this._esc(this._feed.user)}</span>
                    <span class="profile-sub">Home Assistant</span>
                  </div>
                </div>`
              : ""
          }
          ${
            this._entries.length > 1
              ? `<select class="sidebar-select" data-action="entry" aria-label="Account">${entryOptions}</select>`
              : ""
          }
          <button class="btn-ghost full-w" data-action="refresh" ${this._loading ? "disabled" : ""}>
            ${this._loading ? "Refreshing…" : "↻ Refresh feed"}
          </button>
        </div>
      </div>
    `;
  }

  _renderTitleModal() {
    if (!this._detail) return "";
    if (this._detailLoading) {
      return `
        <div class="modal-backdrop" data-action="close-modal">
          <div class="dialog-shell loading-shell" id="active-modal">
            <div class="empty">Loading movie details…</div>
          </div>
        </div>
      `;
    }

    const d = this._detail;
    const tid = d.tmdb_id;
    const posterUrl = d.poster_path ? `${TMDB_POSTER}${d.poster_path}` : null;
    const backdropUrl = d.backdrop_path ? `${TMDB_BACKDROP}${d.backdrop_path}` : null;
    const inShortlist = Boolean(d.shortlisted);
    const shortlistBusy = this._shortlistBusy.has(tid);
    const reactBusy = this._reactionBusy.has(tid);
    const radarrBusy = this._radarrBusy.has(tid);
    const radarr = d.radarr || this._radarrStatus.get(tid);
    const radarrConfigured = Boolean(radarr?.configured || this._feed?.radarr_configured);

    const directors = d.directors || [];
    const cast = d.cast || [];
    const hasPeople = directors.length > 0 || cast.length > 0;
    const seriesParts = this._series?.parts || [];
    const hasOtherSeriesFilms = seriesParts.some((p) => !p.is_current);
    const hasSeries = Boolean(d.collection) && (this._seriesLoading || hasOtherSeriesFilms);
    const seriesName = this._series?.name || d.collection?.name || "Movie Series";
    const currentSeriesIndex = seriesParts.findIndex((p) => p.is_current);
    const seriesChipLabel =
      seriesParts.length > 1 && currentSeriesIndex >= 0
        ? `Part ${currentSeriesIndex + 1} of ${seriesParts.length} · ${seriesName}`
        : seriesParts.length > 1
          ? `${seriesName} · ${seriesParts.length} films`
          : seriesName;
    const originals = this._remakes?.originals || [];
    const remakes = this._remakes?.remakes || [];
    const hasRelated = originals.length > 0 || remakes.length > 0;
    const reception = d.audience_reception || null;
    const receptionMeta = reception ? RECEPTION_META[reception.consensus] || RECEPTION_META.mixed : null;
    const trailer = trailerInfo(d);
    const seen = d.seen;
    const curReaction = seen?.reaction || null;

    const tabs = [
      { id: "details", label: "Details" },
      ...(hasPeople ? [{ id: "cast", label: "Cast & Crew" }] : []),
      ...(hasSeries
        ? [{ id: "series", label: "Movie Series", badge: seriesParts.length > 1 ? String(seriesParts.length) : "" }]
        : []),
      ...(hasRelated ? [{ id: "remakes", label: "Remake & Original", badge: String(originals.length + remakes.length) }] : []),
      { id: "reception", label: "What People Say", pill: receptionMeta ? { text: receptionMeta.pill, cls: receptionMeta.cls } : null },
      { id: "watch", label: "Watch" },
    ];
    if (!tabs.some((t) => t.id === this._detailTab)) {
      this._detailTab = "details";
    }

    const remakeSummary = [
      originals.length > 0 ? `Remake of ${originals.length}` : "",
      remakes.length > 0 ? `Remade ${remakes.length}×` : "",
    ]
      .filter(Boolean)
      .join(" · ");

    return `
      <div class="modal-backdrop" data-action="close-modal">
        <div class="dialog-shell" id="active-modal" role="dialog" aria-label="${this._esc(d.title || "Movie details")}">
          <div class="dialog-hero" ${backdropUrl ? `style="background-image:linear-gradient(to bottom, rgba(17,20,27,0.55), #11141b), url('${this._esc(backdropUrl)}');"` : ""}>
            <div class="dialog-top-controls">
              ${
                this._modalStack.length > 0
                  ? `<button class="icon-btn" data-action="modal-back" title="Back">←</button>`
                  : `<span></span>`
              }
              <button class="icon-btn" data-action="close-modal" title="Close" aria-label="Close">✕</button>
            </div>
            <div class="hero-row">
              ${
                posterUrl
                  ? `<img class="hero-poster" src="${this._esc(posterUrl)}" alt="${this._esc(d.title)}" />`
                  : `<div class="hero-poster fallback">${this._esc(d.title)}</div>`
              }
              <div class="hero-meta">
                <div class="hero-title-line">
                  <h2>${this._esc(d.title || "Movie Details")}</h2>
                  ${d.year ? `<span class="hero-year">${this._esc(d.year)}</span>` : ""}
                  <a
                    class="trailer-btn"
                    href="${this._esc(trailer.url)}"
                    target="_blank"
                    rel="noopener noreferrer"
                    title="${trailer.direct ? "Watch trailer on YouTube" : "Search trailer on YouTube"}"
                  >
                    <span class="yt-play">▶</span> Trailer
                  </a>
                </div>
                ${d.tagline ? `<p class="hero-tagline">“${this._esc(d.tagline)}”</p>` : ""}
                <div class="hero-badges">
                  ${d.match != null ? this._renderMatchRing(d.match, 42) : ""}
                  ${d.imdb_rating != null ? `<span class="chip imdb">IMDb ${Number(d.imdb_rating).toFixed(1)}</span>` : ""}
                  ${d.runtime ? `<span class="chip">${d.runtime} min</span>` : ""}
                  ${d.certificate ? `<span class="chip">${this._esc(d.certificate)}</span>` : ""}
                  ${d.in_jellyfin ? `<span class="chip jellyfin">On Jellyfin</span>` : ""}
                  ${
                    directors.length > 0
                      ? `<span class="hero-dir">Dir. ${directors
                          .slice(0, 2)
                          .map(
                            (p) =>
                              `<button class="inline-link" data-action="person" data-person-id="${p.id}">${this._esc(p.name)}</button>`
                          )
                          .join(", ")}</span>`
                      : ""
                  }
                </div>
                ${
                  hasSeries || hasRelated
                    ? `<div class="hero-pill-row">
                        ${hasSeries ? `<button class="series-chip" data-detail-tab="series">${this._esc(seriesChipLabel)}</button>` : ""}
                        ${hasRelated ? `<button class="remake-chip" data-detail-tab="remakes">${this._esc(remakeSummary)}${this._remakes?.suggested_by_ai ? " · AI" : ""}</button>` : ""}
                      </div>`
                    : ""
                }
                <div class="reaction-dock">
                  <button class="dock-btn ${curReaction === "loved" ? "active loved" : ""}" data-action="react" data-tmdb="${tid}" data-reaction="loved" title="Loved — Could rewatch again and never get bored" ${reactBusy ? "disabled" : ""}>♥ ${curReaction === "loved" ? "Rewatch anytime" : "Loved"}</button>
                  <button class="dock-btn ${curReaction === "liked" ? "active liked" : ""}" data-action="react" data-tmdb="${tid}" data-reaction="liked" title="Liked — Good, could watch once more" ${reactBusy ? "disabled" : ""}>👍 ${curReaction === "liked" ? "Watch once more" : "Liked"}</button>
                  <button class="dock-btn ${curReaction === "okay" ? "active okay" : ""}" data-action="react" data-tmdb="${tid}" data-reaction="okay" title="Okay — Fine once, wouldn’t watch again" ${reactBusy ? "disabled" : ""}>😐 ${curReaction === "okay" ? "One-time watch" : "Okay"}</button>
                  <button class="dock-btn ${curReaction === "disliked" ? "active disliked" : ""}" data-action="react" data-tmdb="${tid}" data-reaction="disliked" title="Didn’t like — Not for me, wouldn’t watch again" ${reactBusy ? "disabled" : ""}>👎 Didn’t like</button>
                  <button class="dock-btn ${seen && !curReaction ? "active" : ""}" data-action="react" data-tmdb="${tid}" data-reaction="" title="Mark as watched without rating" ${reactBusy ? "disabled" : ""}>✓ Watched</button>
                  ${seen ? `<button class="dock-btn clear" data-action="clear-react" data-tmdb="${tid}" ${reactBusy ? "disabled" : ""}>Clear</button>` : ""}
                  <button class="dock-btn shortlist-btn ${inShortlist ? "active saved" : ""}" data-action="shortlist" data-tmdb="${tid}" data-in="${inShortlist}" ${shortlistBusy ? "disabled" : ""}>
                    ${shortlistBusy ? "…" : inShortlist ? "★ Shortlisted" : "☆ Shortlist"}
                  </button>
                </div>
                <p class="reaction-hint">${
                  curReaction === "loved"
                    ? "Could rewatch again and never get bored"
                    : curReaction === "liked"
                      ? "Good — could watch once more"
                      : curReaction === "okay"
                        ? "Fine once — wouldn’t watch again"
                        : curReaction === "disliked"
                          ? "Not for me — wouldn’t watch again"
                          : "Didn’t like · Okay (one-time) · Liked (once more) · Loved (rewatch anytime)"
                }</p>
              </div>
            </div>
          </div>

          <div class="dialog-split">
            <aside class="dialog-rail" role="tablist">
              ${tabs
                .map(
                  (t) => `
                  <button class="rail-tab ${this._detailTab === t.id ? "active" : ""}" data-detail-tab="${t.id}" role="tab" aria-selected="${this._detailTab === t.id}">
                    <span>${t.label}</span>
                    ${t.badge ? `<span class="rail-badge">${this._esc(t.badge)}</span>` : ""}
                    ${t.pill ? `<span class="rec-pill ${t.pill.cls}">${this._esc(t.pill.text)}</span>` : ""}
                  </button>
                `
                )
                .join("")}
            </aside>
            <div class="dialog-pane">
              ${this._renderTitleTabContent(d, { radarr, radarrConfigured, radarrBusy })}
            </div>
          </div>
        </div>
      </div>
    `;
  }

  _renderTitleTabContent(d, { radarr, radarrConfigured, radarrBusy }) {
    if (this._detailTab === "details") {
      const genres = (d.genres || []).map((g) => `<span class="chip">${this._esc(g)}</span>`).join("");
      const reasons = (d.reasons || []).map((r) => `<li>${this._esc(r)}</li>`).join("");
      return `
        <div class="pane-stack">
          ${genres ? `<div class="chip-row">${genres}</div>` : ""}
          ${d.overview ? `<p class="body-copy">${this._esc(d.overview)}</p>` : `<p class="muted">No overview available.</p>`}
          ${d.why ? `<div class="surface-box accent-box"><div class="box-kicker">AI taste take</div><p class="body-copy">${this._esc(d.why)}</p></div>` : ""}
          ${reasons ? `<div class="surface-box"><div class="box-kicker">How it fits you</div><ul class="reason-list">${reasons}</ul></div>` : ""}
        </div>
      `;
    }

    if (this._detailTab === "cast") {
      const groups = [
        ["Directed by", d.directors || []],
        ["Starring", d.cast || []],
      ].filter(([, list]) => list.length > 0);
      return `
        <div class="pane-stack">
          ${groups
            .map(
              ([heading, list]) => `
              <div>
                <div class="box-kicker">${heading}</div>
                <div class="cast-grid">
                  ${list
                    .map((p) => {
                      const photo = p.profile_path ? `${TMDB_PROFILE}${p.profile_path}` : null;
                      const role = p.character || (heading === "Directed by" ? "Director" : "");
                      return `
                        <div class="cast-tile">
                          <button
                            class="cast-avatar-btn"
                            data-action="${photo ? "lightbox" : "person"}"
                            data-person-id="${p.id}"
                            data-person-name="${this._esc(p.name)}"
                            data-person-role="${this._esc(role)}"
                            data-person-photo="${this._esc(p.profile_path || "")}"
                            title="${photo ? "View photo" : "Open person details"}"
                          >
                            ${
                              photo
                                ? `<img src="${this._esc(photo)}" alt="${this._esc(p.name)}" loading="lazy" />`
                                : `<span class="cast-initials">${this._esc((p.name || "?").slice(0, 2).toUpperCase())}</span>`
                            }
                          </button>
                          <button class="cast-name" data-action="person" data-person-id="${p.id}">${this._esc(p.name)}</button>
                          ${role ? `<span class="cast-role" title="${this._esc(role)}">${this._esc(role)}</span>` : ""}
                        </div>
                      `;
                    })
                    .join("")}
                </div>
              </div>
            `
            )
            .join("")}
        </div>
      `;
    }

    if (this._detailTab === "series") {
      if (this._seriesLoading && !this._series) {
        return `<p class="muted">Loading movie series…</p>`;
      }
      const parts = this._series?.parts || [];
      const seriesTitle = this._series?.name || d.collection?.name || "Movie Series";
      const watchedCount = parts.filter((p) => Boolean(p.seen)).length;
      const progressPct = parts.length > 0 ? Math.round((watchedCount / parts.length) * 100) : 0;
      const reactionLabels = {
        loved: "♥ Loved",
        liked: "👍 Liked",
        okay: "😐 Okay",
        disliked: "👎 Disliked",
      };
      return `
        <div class="pane-stack">
          <div class="surface-box">
            <div class="series-header-row">
              <div class="series-title">${this._esc(seriesTitle)}</div>
              <div class="series-counts">
                <span>${parts.length} ${parts.length === 1 ? "film" : "films"}</span>
                ${watchedCount > 0 ? `<span class="series-watched-pill">${watchedCount} of ${parts.length} watched</span>` : ""}
              </div>
            </div>
            ${
              watchedCount > 0
                ? `<div class="series-progress-track"><div class="series-progress-fill" style="width:${progressPct}%"></div></div>`
                : ""
            }
            ${this._series?.overview ? `<p class="body-copy">${this._esc(this._series.overview)}</p>` : ""}
          </div>
          <div class="mini-poster-grid">
            ${parts
              .map((f, idx) => {
                const badgeHtml = f.is_current
                  ? `<span class="series-status-badge current">Current</span>`
                  : f.seen?.reaction
                    ? `<span class="series-status-badge seen">${this._esc(reactionLabels[f.seen.reaction] || "✓ Seen")}</span>`
                    : f.seen
                      ? `<span class="series-status-badge seen">✓ Seen</span>`
                      : f.match != null
                        ? `<span class="series-status-badge match">${this._esc(f.match)}%</span>`
                        : "";
                const ratingLabel = f.imdb?.rating
                  ? `IMDb ${Number(f.imdb.rating).toFixed(1)}`
                  : f.vote_average
                    ? `★ ${Number(f.vote_average).toFixed(1)}`
                    : "";
                const watchLabel = f.on_jellyfin
                  ? "Jellyfin"
                  : (f.streaming_services || [])[0] || "";
                const inner = `
                  <div class="mini-poster-wrap">
                    ${
                      f.poster_path
                        ? `<img src="${TMDB_POSTER}${this._esc(f.poster_path)}" alt="${this._esc(f.title)}" loading="lazy" />`
                        : `<div class="poster-fallback">${this._esc(f.title)}</div>`
                    }
                    <span class="series-order-badge">#${idx + 1}</span>
                    ${badgeHtml}
                    ${watchLabel ? `<span class="series-watch-badge">${this._esc(watchLabel)}</span>` : ""}
                  </div>
                  <div class="mini-poster-title">${this._esc(f.title)}</div>
                  <div class="mini-poster-sub">${[f.year || "Upcoming", ratingLabel].filter(Boolean).map((x) => this._esc(x)).join(" · ")}</div>
                `;
                if (f.is_current) {
                  return `<div class="mini-poster-tile series-current" aria-current="true">${inner}</div>`;
                }
                return `<button class="mini-poster-tile" data-action="open-related" data-tmdb="${f.tmdb_id}">${inner}</button>`;
              })
              .join("")}
          </div>
        </div>
      `;
    }

    if (this._detailTab === "remakes") {
      const originals = this._remakes?.originals || [];
      const remakes = this._remakes?.remakes || [];
      const renderFilmGroup = (title, items) => `
        <div>
          <div class="box-kicker">${this._esc(title)}</div>
          <div class="mini-poster-grid">
            ${items
              .map(
                (f) => `
                <button class="mini-poster-tile" data-action="open-related" data-tmdb="${f.tmdb_id}">
                  <div class="mini-poster-wrap">
                    ${
                      f.poster_path
                        ? `<img src="${TMDB_POSTER}${this._esc(f.poster_path)}" alt="${this._esc(f.title)}" loading="lazy" />`
                        : `<div class="poster-fallback">${this._esc(f.title)}</div>`
                    }
                  </div>
                  <div class="mini-poster-title">${this._esc(f.title)}</div>
                  <div class="mini-poster-sub">${[f.year, formatLanguage(f.original_language)].filter(Boolean).map((x) => this._esc(x)).join(" · ")}</div>
                </button>
              `
              )
              .join("")}
          </div>
        </div>
      `;
      return `
        <div class="pane-stack">
          ${originals.length > 0 ? renderFilmGroup("Remake of", originals) : ""}
          ${remakes.length > 0 ? renderFilmGroup(`Remade ${remakes.length} ${remakes.length === 1 ? "time" : "times"}`, remakes) : ""}
          ${this._remakes?.suggested_by_ai ? `<p class="muted-xs">Remake links suggested by AI and verified against TMDb.</p>` : ""}
        </div>
      `;
    }

    if (this._detailTab === "reception") {
      const rec = d.audience_reception;
      if (!rec) {
        return `
          <div class="surface-box center-box">
            <div class="box-kicker">What People Say</div>
            <p class="body-copy">Get a spoiler-free summary of audience and critic reception — what viewers loved, common criticisms, and who it’s best for.</p>
            <button class="btn-accent" data-action="gen-reception" data-tmdb="${d.tmdb_id}" data-force="false" ${this._receptionBusy ? "disabled" : ""}>
              ${this._receptionBusy ? "Generating summary…" : "Summarize reception"}
            </button>
          </div>
        `;
      }
      const meta = RECEPTION_META[rec.consensus] || RECEPTION_META.mixed;
      const praised = rec.praised || [];
      const criticisms = rec.criticisms || [];
      return `
        <div class="pane-stack">
          <div class="surface-box">
            <div class="rec-header">
              <span class="rec-pill ${meta.cls}">${this._esc(meta.heading)}</span>
              <button class="btn-ghost sm" data-action="gen-reception" data-tmdb="${d.tmdb_id}" data-force="true" ${this._receptionBusy ? "disabled" : ""}>
                ${this._receptionBusy ? "Refreshing…" : "↻ Refresh"}
              </button>
            </div>
            <p class="body-copy">${this._esc(rec.summary)}</p>
          </div>
          ${
            praised.length > 0 || criticisms.length > 0
              ? `<div class="rec-columns">
                  ${
                    praised.length > 0
                      ? `<div class="surface-box">
                          <div class="box-kicker good">What viewers praised</div>
                          <ul class="bullet-list good">${praised.map((p) => `<li>${this._esc(p)}</li>`).join("")}</ul>
                        </div>`
                      : ""
                  }
                  ${
                    criticisms.length > 0
                      ? `<div class="surface-box">
                          <div class="box-kicker warn">Common criticisms</div>
                          <ul class="bullet-list warn">${criticisms.map((c) => `<li>${this._esc(c)}</li>`).join("")}</ul>
                        </div>`
                      : ""
                  }
                </div>`
              : ""
          }
          ${
            rec.best_for
              ? `<div class="surface-box accent-box"><div class="box-kicker">Best for</div><p class="body-copy">${this._esc(rec.best_for)}</p></div>`
              : ""
          }
          <p class="muted-xs">${
            rec.review_count
              ? `Spoiler-free AI summary grounded in ${rec.review_count} TMDb viewer ${rec.review_count === 1 ? "review" : "reviews"}.`
              : "Spoiler-free AI summary of general audience and critic reception."
          }</p>
        </div>
      `;
    }

    // Watch tab
    const offers = d.availability?.offers || [];
    const flatrate = offers.filter((o) => o.type === "flatrate");
    const other = offers.filter((o) => o.type !== "flatrate");
    let radarrLabel = "Request in Radarr";
    let radarrDisabled = radarrBusy;
    if (radarrBusy) radarrLabel = "Requesting…";
    else if (radarr?.has_file) {
      radarrLabel = "Downloaded in Radarr";
      radarrDisabled = true;
    } else if (radarr?.monitored) {
      radarrLabel = "Monitored in Radarr";
      radarrDisabled = true;
    }

    return `
      <div class="pane-stack">
        ${
          d.in_jellyfin
            ? `<div class="surface-box"><div class="box-kicker">Your library</div><span class="chip jellyfin">Available on Jellyfin</span></div>`
            : ""
        }
        ${
          flatrate.length > 0
            ? `<div class="surface-box">
                <div class="box-kicker">Stream with subscription</div>
                <div class="chip-row">${flatrate.map((o) => `<span class="chip">${this._esc(o.provider_name)}</span>`).join("")}</div>
              </div>`
            : ""
        }
        ${
          other.length > 0
            ? `<div class="surface-box">
                <div class="box-kicker">Rent or buy</div>
                <div class="chip-row">${other.slice(0, 12).map((o) => `<span class="chip">${this._esc(o.provider_name)}</span>`).join("")}</div>
              </div>`
            : ""
        }
        ${
          !d.in_jellyfin && offers.length === 0
            ? `<p class="muted">No streaming offers listed in your region.</p>`
            : ""
        }
        ${
          radarrConfigured
            ? `<div class="surface-box">
                <div class="box-kicker">Radarr</div>
                <button class="btn-accent" data-action="radarr" data-tmdb="${d.tmdb_id}" ${radarrDisabled ? "disabled" : ""}>
                  ${radarrLabel}
                </button>
              </div>`
            : ""
        }
      </div>
    `;
  }

  _renderPersonModal() {
    if (!this._person) return "";
    if (this._personLoading) {
      return `
        <div class="modal-backdrop" data-action="close-modal">
          <div class="dialog-shell loading-shell" id="active-modal">
            <div class="empty">Loading person dossier…</div>
          </div>
        </div>
      `;
    }
    const p = this._person;
    const photo = p.profile_path ? `${TMDB_PROFILE_LARGE}${p.profile_path}` : null;
    const allFilms = p.filmography || [];
    const films = allFilms.filter((f) => {
      if (this._personRoleFilter === "acting") return f.department === "Acting" || Boolean(f.character);
      if (this._personRoleFilter === "directing") return f.department === "Directing" || f.job === "Director";
      return true;
    });
    const aff = p.affinity;
    const hasAffinity =
      aff && (aff.rated_count > 0 || aff.loved_count > 0 || aff.liked_count > 0 || aff.okay_count > 0);
    const lifeBits = [
      p.birthday ? `Born ${p.birthday}` : "",
      p.deathday ? `Died ${p.deathday}` : "",
      p.place_of_birth || "",
    ].filter(Boolean);

    return `
      <div class="modal-backdrop" data-action="close-modal">
        <div class="dialog-shell person-shell" id="active-modal" role="dialog" aria-label="${this._esc(p.name || "Person")}">
          <div class="person-grid">
            <aside class="person-dossier">
              <div class="dialog-top-controls compact">
                ${this._modalStack.length > 0 ? `<button class="icon-btn" data-action="modal-back" title="Back">←</button>` : `<span></span>`}
                <button class="icon-btn mobile-only" data-action="close-modal" title="Close">✕</button>
              </div>
              <div class="dossier-photo">
                ${
                  photo
                    ? `<img src="${this._esc(photo)}" alt="${this._esc(p.name)}" />`
                    : `<div class="poster-fallback">${this._esc(p.name || "?")}</div>`
                }
                ${p.known_for_department ? `<span class="dept-pill">${this._esc(p.known_for_department)}</span>` : ""}
              </div>
              <h2 class="dossier-name">${this._esc(p.name)}</h2>
              ${lifeBits.length > 0 ? `<p class="dossier-life">${this._esc(lifeBits.join(" · "))}</p>` : ""}
              ${
                hasAffinity
                  ? `<div class="surface-box accent-box">
                      <div class="box-kicker">Taste affinity</div>
                      <div class="affinity-stats">
                        ${aff.loved_count ? `<span class="chip">♥ ${aff.loved_count} rewatch anytime</span>` : ""}
                        ${aff.liked_count ? `<span class="chip">👍 ${aff.liked_count} watch once more</span>` : ""}
                        ${aff.okay_count ? `<span class="chip">😐 ${aff.okay_count} one-time watch</span>` : ""}
                        ${aff.disliked_count ? `<span class="chip">👎 ${aff.disliked_count} didn’t like</span>` : ""}
                        ${aff.rated_count ? `<span class="chip">✓ ${aff.rated_count} rated</span>` : ""}
                      </div>
                    </div>`
                  : ""
              }
              ${
                p.biography
                  ? `<div class="dossier-bio-wrap">
                      <div class="box-kicker">About</div>
                      <p class="dossier-bio ${this._personBioExpanded ? "expanded" : ""}">${this._esc(p.biography)}</p>
                      ${
                        p.biography.length > 260
                          ? `<button class="inline-link" data-action="toggle-bio">${this._personBioExpanded ? "Show less" : "Read more"}</button>`
                          : ""
                      }
                    </div>`
                  : ""
              }
            </aside>

            <section class="person-films">
              <div class="person-films-head">
                <div>
                  <h3>Filmography <span class="count-muted">(${films.length})</span></h3>
                  <div class="person-films-controls">
                    <div class="segmented-sm">
                      <button class="seg-btn ${this._personRoleFilter === "all" ? "active" : ""}" data-person-filter="all">All</button>
                      <button class="seg-btn ${this._personRoleFilter === "acting" ? "active" : ""}" data-person-filter="acting">Acting</button>
                      <button class="seg-btn ${this._personRoleFilter === "directing" ? "active" : ""}" data-person-filter="directing">Directing</button>
                    </div>
                    ${films.length > 0 ? this._renderSelectBtn("person") : ""}
                  </div>
                </div>
                <button class="icon-btn desktop-only" data-action="close-modal" title="Close" aria-label="Close">✕</button>
              </div>
              <div class="mini-poster-grid person-poster-grid">
                ${films
                  .map((f) => {
                    const pSel = this._personSelecting;
                    const pChecked = pSel && this._personSelected.has(f.tmdb_id);
                    return `
                    <button
                      class="mini-poster-tile ${pSel ? "selecting" : ""} ${pChecked ? "selected" : ""}"
                      data-action="${pSel ? "select-card" : "open-related"}"
                      data-scope="person"
                      data-tmdb="${f.tmdb_id}"
                    >
                      <div class="mini-poster-wrap">
                        ${
                          f.poster_path
                            ? `<img src="${TMDB_POSTER}${this._esc(f.poster_path)}" alt="${this._esc(f.title)}" loading="lazy" />`
                            : `<div class="poster-fallback">${this._esc(f.title)}</div>`
                        }
                        ${
                          pSel
                            ? `<span class="select-check sm ${pChecked ? "checked" : ""}" aria-hidden="true">${pChecked ? "✓" : ""}</span>`
                            : `${f.match != null ? `<div class="mini-ring">${this._renderMatchRing(f.match, 32)}</div>` : ""}`
                        }
                        ${f.watched && !pSel ? `<span class="watched-tag">✓</span>` : ""}
                      </div>
                      <div class="mini-poster-title">${this._esc(f.title)}</div>
                      <div class="mini-poster-sub">${[f.year, f.character || f.job].filter(Boolean).map((x) => this._esc(x)).join(" · ")}</div>
                    </button>
                  `;
                  })
                  .join("")}
              </div>
              ${this._renderBulkBar("person", films)}
            </section>
          </div>
        </div>
      </div>
    `;
  }

  _renderLightbox() {
    if (!this._lightbox) return "";
    const lb = this._lightbox;
    const photo = lb.profile_path ? `${TMDB_PROFILE_LARGE}${lb.profile_path}` : null;
    return `
      <div class="lightbox-backdrop" data-action="close-lightbox">
        <div class="lightbox-card" id="lightbox-card">
          <button class="icon-btn lightbox-close" data-action="close-lightbox" aria-label="Close photo">✕</button>
          ${photo ? `<img class="lightbox-img" src="${this._esc(photo)}" alt="${this._esc(lb.name)}" />` : ""}
          <div class="lightbox-foot">
            <div>
              <div class="lightbox-name">${this._esc(lb.name)}</div>
              ${lb.role ? `<div class="lightbox-role">${this._esc(lb.role)}</div>` : ""}
            </div>
            <button class="btn-accent" data-action="lightbox-person" data-person-id="${lb.id}">View full filmography →</button>
          </div>
        </div>
      </div>
    `;
  }

  _render() {
    const allTop = this._feed?.high_rated_recommendations || [];
    const topMovies = this._filteredTopMovies();
    const shortlisted = this._feed?.shortlisted || [];

    let list = [];
    if (this._tab === "top") list = topMovies;
    else if (this._tab === "shortlist") list = shortlisted;
    else if (this._tab === "search") list = this._searchResults;
    else if (this._tab === "ask") list = this._askResults;

    const showRail = !this._narrow && !this._sidebarCollapsed;
    const tabHeading =
      this._tab === "top"
        ? `Discover`
        : this._tab === "shortlist"
          ? `Shortlist`
          : this._tab === "search"
            ? `Search`
            : `Ask AI`;

    this.shadowRoot.innerHTML = `
      <style>
        :host {
          display: block;
          min-height: 100vh;
          background: #0b0d12;
          color: #e7e9ee;
          font-family: ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
          -webkit-font-smoothing: antialiased;
          color-scheme: dark;
          --accent: #f5a524;
          --accent-strong: #ffb84d;
          --page: #0b0d12;
          --dialog: #11141b;
          --dossier: #0e1118;
          --menu: #151922;
          --border: rgba(255, 255, 255, 0.10);
          --surface: rgba(255, 255, 255, 0.03);
          --muted: rgba(231, 233, 238, 0.60);
          --faint: rgba(231, 233, 238, 0.40);
        }
        * { box-sizing: border-box; }
        .shell { display: flex; min-height: 100vh; background: var(--page); }

        /* Sidebar rail & mobile drawer */
        .sidebar-rail {
          position: sticky; top: 0; height: 100vh; width: 272px; flex: 0 0 272px;
          border-right: 1px solid var(--border); background: var(--page);
        }
        .sidebar-inner { display: flex; flex-direction: column; height: 100%; padding: 16px 14px; gap: 16px; }
        .sidebar-header { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 2px 4px; }
        .brand-lockup { display: flex; align-items: center; gap: 10px; cursor: pointer; }
        .brand-text { display: flex; flex-direction: column; }
        .brand-name { font-size: 17px; font-weight: 650; letter-spacing: -0.02em; color: #fff; line-height: 1.15; }
        .brand-ver { font-size: 11px; color: var(--faint); margin-top: 2px; font-variant-numeric: tabular-nums; }
        .sidebar-nav { display: flex; flex-direction: column; gap: 4px; flex: 1; overflow-y: auto; }
        .nav-row {
          display: flex; align-items: center; gap: 11px; width: 100%; border: 1px solid transparent;
          background: transparent; color: #e7e9ee; padding: 9px 10px; border-radius: 14px;
          cursor: pointer; text-align: left; transition: background 0.15s, border-color 0.15s;
        }
        .nav-row:hover { background: rgba(255,255,255,0.05); }
        .nav-row.active { background: rgba(245,165,36,0.12); border-color: rgba(245,165,36,0.28); }
        .nav-icon {
          width: 34px; height: 34px; border-radius: 999px; display: grid; place-items: center;
          background: rgba(255,255,255,0.07); font-size: 15px; flex-shrink: 0; color: rgba(255,255,255,0.85);
        }
        .nav-row.active .nav-icon { background: rgba(245,165,36,0.22); color: var(--accent-strong); }
        .nav-labels { display: flex; flex-direction: column; min-width: 0; flex: 1; }
        .nav-title { font-size: 14px; font-weight: 600; color: #fff; }
        .nav-sub { font-size: 11px; color: var(--muted); }
        .nav-count {
          font-size: 11px; font-weight: 700; padding: 2px 8px; border-radius: 999px;
          background: rgba(255,255,255,0.08); color: rgba(255,255,255,0.75); font-variant-numeric: tabular-nums;
        }
        .nav-row.active .nav-count { background: var(--accent); color: #000; }
        .sidebar-footer { display: flex; flex-direction: column; gap: 10px; border-top: 1px solid var(--border); padding-top: 12px; }
        .profile-row { display: flex; align-items: center; gap: 10px; padding: 4px; }
        .profile-avatar {
          width: 32px; height: 32px; border-radius: 999px; display: grid; place-items: center;
          background: rgba(245,165,36,0.2); color: var(--accent-strong); font-weight: 700; font-size: 13px;
        }
        .profile-meta { display: flex; flex-direction: column; min-width: 0; }
        .profile-name { font-size: 13px; font-weight: 600; color: #fff; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .profile-sub { font-size: 11px; color: var(--faint); }
        .sidebar-select { width: 100%; }

        .drawer-backdrop { position: fixed; inset: 0; z-index: 45; background: rgba(0,0,0,0.65); display: flex; }
        .drawer-panel {
          width: min(320px, 86vw); height: 100%; background: var(--page);
          border-right: 1px solid var(--border); box-shadow: 0 24px 64px rgba(0,0,0,0.7);
          animation: drawer-in 0.18s ease-out;
        }
        @keyframes drawer-in { from { transform: translateX(-100%); } to { transform: translateX(0); } }

        /* Main area */
        .main-col { flex: 1; min-width: 0; display: flex; flex-direction: column; }
        .top-bar {
          display: flex; align-items: center; gap: 10px; padding: 14px 20px 0;
          max-width: 1120px; width: 100%; margin: 0 auto;
        }
        .content { max-width: 1120px; width: 100%; margin: 0 auto; padding: 20px 20px 40px; }
        .page-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; margin-bottom: 18px; }
        .page-head h1 { margin: 0; font-size: 24px; font-weight: 700; letter-spacing: -0.02em; color: #fff; }
        .icon-btn {
          width: 34px; height: 34px; border-radius: 999px; border: none; flex-shrink: 0;
          background: rgba(255,255,255,0.07); color: rgba(255,255,255,0.85);
          display: grid; place-items: center; cursor: pointer; font-size: 15px; transition: background 0.15s;
        }
        .icon-btn:hover { background: rgba(255,255,255,0.14); color: #fff; }

        /* Controls & Segmented Capsule */
        select, input[type="text"], input[type="number"] {
          background: rgba(0,0,0,0.35); color: #e7e9ee; border: 1px solid var(--border);
          border-radius: 10px; padding: 8px 12px; font-size: 14px; outline: none;
        }
        select:focus, input:focus { border-color: var(--accent); box-shadow: 0 0 0 2px rgba(245,165,36,0.25); }
        .segmented {
          display: inline-flex; align-items: center; gap: 4px; padding: 4px;
          border-radius: 14px; border: 1px solid var(--border); background: rgba(255,255,255,0.04);
        }
        .segmented-sm {
          display: inline-flex; align-items: center; gap: 4px; padding: 3px; margin-top: 6px;
          border-radius: 11px; border: 1px solid var(--border); background: rgba(255,255,255,0.04);
        }
        .seg-btn {
          border: 1px solid transparent; background: transparent; color: var(--muted);
          padding: 6px 12px; border-radius: 10px; font-size: 12px; font-weight: 600; cursor: pointer;
        }
        .seg-btn:hover { color: #fff; }
        .seg-btn.active { background: rgba(255,255,255,0.14); border-color: rgba(255,255,255,0.15); color: #fff; }
        .filter-bar, .search-bar { display: flex; gap: 10px; margin-bottom: 18px; flex-wrap: wrap; align-items: center; }
        .search-bar input[name="query"], .search-bar input[name="ask"] { flex: 1; min-width: 220px; }
        .search-bar input[name="year"] { width: 96px; }
        .check-label { display: flex; align-items: center; gap: 6px; font-size: 13px; color: var(--muted); }
        .btn-accent {
          border: none; border-radius: 10px; padding: 8px 14px; font-size: 13px; font-weight: 650;
          background: var(--accent); color: #000; cursor: pointer; transition: background 0.15s;
        }
        .btn-accent:hover { background: var(--accent-strong); }
        .btn-accent:disabled { opacity: 0.55; cursor: default; }
        .btn-ghost {
          border: 1px solid var(--border); border-radius: 10px; padding: 8px 12px; font-size: 13px; font-weight: 600;
          background: rgba(255,255,255,0.04); color: rgba(255,255,255,0.8); cursor: pointer;
        }
        .btn-ghost:hover { background: rgba(255,255,255,0.09); color: #fff; }
        .btn-ghost.sm { padding: 5px 10px; font-size: 12px; }
        .full-w { width: 100%; }

        /* Poster Grid (matches web Discover) */
        .poster-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
          gap: 14px;
        }
        .poster-card {
          display: flex; flex-direction: column; border-radius: 14px; overflow: hidden;
          border: 1px solid var(--border); background: var(--surface);
          transition: transform 0.15s, border-color 0.15s;
        }
        .poster-card:hover { transform: translateY(-2px); border-color: rgba(255,255,255,0.22); }
        .poster-media {
          position: relative; aspect-ratio: 2 / 3; background: rgba(255,255,255,0.05);
          overflow: hidden; cursor: pointer;
        }
        .poster-media img { width: 100%; height: 100%; object-fit: cover; display: block; }
        .poster-gradient {
          position: absolute; inset: 0; pointer-events: none;
          background: linear-gradient(to top, rgba(11,13,18,0.7) 0%, transparent 38%);
        }
        .poster-fallback {
          width: 100%; height: 100%; display: flex; align-items: center; justify-content: center;
          padding: 12px; text-align: center; font-size: 12px; color: var(--faint);
        }
        .poster-ring { position: absolute; top: 8px; left: 8px; }
        .match-ring { position: relative; display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0; }
        .match-ring svg { display: block; }
        .match-ring span {
          position: absolute; font-weight: 700; color: #fff; font-variant-numeric: tabular-nums;
          letter-spacing: -0.02em; line-height: 1;
        }
        .match-ring small { font-size: 0.7em; opacity: 0.75; }
        .poster-bookmark {
          position: absolute; top: 8px; right: 8px; width: 30px; height: 30px; border-radius: 999px;
          border: 1px solid rgba(255,255,255,0.16); background: rgba(11,13,18,0.75); color: rgba(255,255,255,0.8);
          display: grid; place-items: center; cursor: pointer; font-size: 15px;
        }
        .poster-bookmark.saved { background: rgba(245,165,36,0.25); border-color: rgba(245,165,36,0.6); color: var(--accent-strong); }
        .poster-jf-dot {
          position: absolute; bottom: 8px; left: 8px; font-size: 10px; font-weight: 700;
          padding: 2px 6px; border-radius: 6px; background: rgba(168,85,247,0.85); color: #fff;
        }
        .poster-info { padding: 10px 11px 12px; display: flex; flex-direction: column; gap: 4px; cursor: pointer; flex: 1; }
        .poster-title {
          margin: 0; font-size: 14px; font-weight: 600; color: #fff; line-height: 1.25;
          display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
        }
        .poster-meta { display: flex; align-items: center; gap: 8px; font-size: 12px; color: var(--muted); font-variant-numeric: tabular-nums; }
        .imdb-inline { color: #facc15; font-weight: 600; }
        .poster-services { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 2px; }
        .mini-chip {
          font-size: 10px; padding: 2px 6px; border-radius: 6px;
          background: rgba(255,255,255,0.07); color: rgba(255,255,255,0.75);
        }
        .poster-why {
          margin: 4px 0 0; font-size: 11px; line-height: 1.35; color: var(--accent-strong);
          display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden;
        }

        /* Chips & Banners */
        .chip-row { display: flex; flex-wrap: wrap; gap: 6px; }
        .chip {
          font-size: 11px; font-weight: 550; padding: 3px 9px; border-radius: 999px;
          background: rgba(255,255,255,0.08); color: rgba(255,255,255,0.85);
        }
        .chip.imdb { background: rgba(245,197,24,0.16); color: #facc15; border: 1px solid rgba(245,197,24,0.25); }
        .chip.jellyfin { background: rgba(168,85,247,0.2); color: #d8b4fe; border: 1px solid rgba(168,85,247,0.3); }
        .banner {
          padding: 12px 14px; border-radius: 12px; margin-bottom: 16px; font-size: 13px;
          background: rgba(239,68,68,0.14); border: 1px solid rgba(239,68,68,0.3); color: #fca5a5;
        }
        .empty { text-align: center; padding: 48px 16px; color: var(--muted); font-size: 14px; }

        /* Movie & Person Dialogs */
        .modal-backdrop {
          position: fixed; inset: 0; z-index: 50; background: rgba(0,0,0,0.78);
          backdrop-filter: blur(4px); display: flex; align-items: center; justify-content: center; padding: 16px;
        }
        .dialog-shell {
          background: var(--dialog); border: 1px solid var(--border); border-radius: 18px;
          width: 100%; max-width: 960px; height: min(88vh, 820px);
          display: flex; flex-direction: column; overflow: hidden;
          box-shadow: 0 24px 80px rgba(0,0,0,0.75);
        }
        .loading-shell { height: auto; max-width: 440px; padding: 20px; }
        .dialog-hero {
          padding: 16px 20px 18px; border-bottom: 1px solid var(--border);
          background-size: cover; background-position: center; flex-shrink: 0;
        }
        .dialog-top-controls { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; }
        .dialog-top-controls.compact { margin-bottom: 12px; }
        .hero-row { display: flex; gap: 16px; align-items: flex-start; }
        .hero-poster {
          width: 100px; aspect-ratio: 2 / 3; border-radius: 10px; object-fit: cover;
          border: 1px solid var(--border); flex-shrink: 0; background: rgba(255,255,255,0.05);
        }
        .hero-meta { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 8px; }
        .hero-title-line { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; }
        .hero-title-line h2 { margin: 0; font-size: 21px; font-weight: 700; letter-spacing: -0.02em; color: #fff; }
        .hero-year { font-size: 16px; color: var(--muted); font-variant-numeric: tabular-nums; }
        .trailer-btn {
          display: inline-flex; align-items: center; gap: 5px; text-decoration: none;
          padding: 4px 10px; border-radius: 999px; font-size: 12px; font-weight: 600;
          background: rgba(239,68,68,0.16); border: 1px solid rgba(239,68,68,0.38); color: #fecaca;
          transition: background 0.15s;
        }
        .trailer-btn:hover { background: rgba(239,68,68,0.28); color: #fff; }
        .yt-play { font-size: 10px; color: #ef4444; }
        .hero-tagline { margin: 0; font-style: italic; font-size: 13px; color: var(--muted); }
        .hero-badges { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; }
        .hero-dir { font-size: 12px; color: var(--muted); }
        .inline-link {
          border: none; background: none; padding: 0; color: var(--accent-strong);
          font-size: inherit; cursor: pointer; text-decoration: underline; text-underline-offset: 2px;
        }
        .hero-pill-row { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
        .series-chip {
          align-self: flex-start; border: 1px solid rgba(56,189,248,0.35); background: rgba(56,189,248,0.14);
          color: #bae6fd; border-radius: 999px; padding: 3px 10px; font-size: 11px; font-weight: 600; cursor: pointer;
        }
        .series-chip:hover { background: rgba(56,189,248,0.24); }
        .remake-chip {
          align-self: flex-start; border: 1px solid rgba(245,165,36,0.35); background: rgba(245,165,36,0.12);
          color: var(--accent-strong); border-radius: 999px; padding: 3px 10px; font-size: 11px; font-weight: 600; cursor: pointer;
        }
        .series-header-row { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; }
        .series-title { font-size: 15px; font-weight: 700; color: #fff; }
        .series-counts { display: flex; align-items: center; gap: 8px; font-size: 12px; color: var(--muted); }
        .series-watched-pill {
          border-radius: 999px; border: 1px solid rgba(52,211,153,0.35); background: rgba(52,211,153,0.15);
          color: #6ee7b7; padding: 2px 8px; font-size: 11px; font-weight: 600;
        }
        .series-progress-track { height: 6px; width: 100%; border-radius: 999px; background: rgba(255,255,255,0.1); overflow: hidden; }
        .series-progress-fill { height: 100%; border-radius: 999px; background: linear-gradient(90deg, #38bdf8, #34d399); }
        .mini-poster-tile.series-current {
          border-color: var(--accent); box-shadow: 0 0 0 1px rgba(245,165,36,0.45); cursor: default;
        }
        .mini-poster-tile.series-current:hover { transform: none; }
        .mini-poster-tile.series-current .mini-poster-title { color: var(--accent-strong); }
        .series-order-badge {
          position: absolute; top: 5px; left: 5px; border-radius: 5px; padding: 2px 5px;
          background: rgba(0,0,0,0.75); color: rgba(255,255,255,0.92); font-size: 10px; font-weight: 700;
        }
        .series-status-badge {
          position: absolute; top: 5px; right: 5px; border-radius: 5px; padding: 2px 6px;
          font-size: 10px; font-weight: 700; background: rgba(0,0,0,0.78); color: #fff;
        }
        .series-status-badge.current { background: var(--accent); color: #000; }
        .series-status-badge.seen { background: rgba(16,185,129,0.85); color: #fff; }
        .series-status-badge.match { color: var(--accent-strong); }
        .series-watch-badge {
          position: absolute; left: 5px; bottom: 5px; max-width: calc(100% - 10px); overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
          border-radius: 5px; padding: 2px 5px; background: rgba(0,0,0,0.75); color: rgba(255,255,255,0.88); font-size: 10px; font-weight: 600;
        }
        .reaction-dock {
          display: inline-flex; flex-wrap: wrap; align-items: center; gap: 4px; align-self: flex-start;
          padding: 4px; border-radius: 999px; border: 1px solid var(--border); background: #161a23;
        }
        .dock-btn {
          border: none; background: transparent; color: rgba(255,255,255,0.75);
          padding: 5px 10px; border-radius: 999px; font-size: 12px; font-weight: 600; cursor: pointer;
        }
        .dock-btn:hover { background: rgba(255,255,255,0.08); color: #fff; }
        .dock-btn.active { background: rgba(255,255,255,0.16); color: #fff; }
        .dock-btn.active.loved { background: rgba(52,211,153,0.22); color: #6ee7b7; }
        .dock-btn.active.liked { background: rgba(245,158,11,0.22); color: #fcd34d; }
        .dock-btn.active.okay { background: rgba(148,163,184,0.25); color: #e2e8f0; }
        .dock-btn.active.disliked { background: rgba(244,63,94,0.25); color: #fda4af; }
        .dock-btn.active.saved { background: rgba(245,165,36,0.22); color: var(--accent-strong); }
        .reaction-hint { margin: 2px 0 0; font-size: 11px; color: rgba(255,255,255,0.52); }

        /* Left-rail tabs inside Movie Dialog */
        .dialog-split { display: flex; flex: 1; min-height: 0; }
        .dialog-rail {
          width: 196px; flex: 0 0 196px; border-right: 1px solid var(--border);
          padding: 12px 10px; display: flex; flex-direction: column; gap: 4px; overflow-y: auto;
          background: rgba(255,255,255,0.015);
        }
        .rail-tab {
          display: flex; align-items: center; justify-content: space-between; gap: 6px;
          width: 100%; border: 1px solid transparent; background: transparent; color: var(--muted);
          padding: 9px 11px; border-radius: 11px; font-size: 13px; font-weight: 600;
          cursor: pointer; text-align: left;
        }
        .rail-tab:hover { background: rgba(255,255,255,0.05); color: #fff; }
        .rail-tab.active { background: rgba(255,255,255,0.12); border-color: rgba(255,255,255,0.14); color: #fff; }
        .rail-badge {
          font-size: 10px; font-weight: 700; padding: 1px 6px; border-radius: 999px;
          background: var(--accent); color: #000;
        }
        .dialog-pane { flex: 1; min-width: 0; overflow-y: auto; padding: 18px 20px; }
        .pane-stack { display: flex; flex-direction: column; gap: 14px; }
        .body-copy { margin: 0; font-size: 14px; line-height: 1.55; color: rgba(231,233,238,0.88); }
        .muted { margin: 0; font-size: 13px; color: var(--muted); }
        .muted-xs { margin: 0; font-size: 11px; color: var(--faint); }
        .surface-box {
          padding: 13px 15px; border-radius: 14px; border: 1px solid var(--border);
          background: var(--surface); display: flex; flex-direction: column; gap: 8px;
        }
        .surface-box.accent-box { border-color: rgba(245,165,36,0.28); background: rgba(245,165,36,0.06); }
        .center-box { align-items: flex-start; }
        .box-kicker {
          font-size: 11px; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; color: var(--faint);
        }
        .box-kicker.good { color: #6ee7b7; }
        .box-kicker.warn { color: #fcd34d; }
        .reason-list, .bullet-list { margin: 0; padding-left: 18px; display: flex; flex-direction: column; gap: 5px; font-size: 13px; color: rgba(231,233,238,0.85); }

        /* Cast & Crew circular tiles grid */
        .cast-grid {
          display: grid; grid-template-columns: repeat(auto-fill, minmax(108px, 1fr));
          gap: 16px; margin-top: 10px;
        }
        .cast-tile { display: flex; flex-direction: column; align-items: center; text-align: center; gap: 5px; }
        .cast-avatar-btn {
          width: 82px; height: 82px; border-radius: 999px; overflow: hidden; padding: 0;
          border: 2px solid rgba(255,255,255,0.12); background: #181d2a; cursor: pointer;
          transition: transform 0.15s, border-color 0.15s; display: grid; place-items: center;
        }
        .cast-avatar-btn:hover { transform: scale(1.05); border-color: var(--accent); }
        .cast-avatar-btn img { width: 100%; height: 100%; object-fit: cover; display: block; }
        .cast-initials { font-size: 18px; font-weight: 700; color: var(--muted); }
        .cast-name {
          border: none; background: none; padding: 0; color: #fff; font-size: 12px; font-weight: 600;
          cursor: pointer; line-height: 1.25;
        }
        .cast-name:hover { color: var(--accent-strong); text-decoration: underline; }
        .cast-role {
          font-size: 11px; color: var(--muted); line-height: 1.2;
          display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
        }

        /* Reception badges & columns */
        .rec-header { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
        .rec-pill {
          font-size: 10px; font-weight: 700; padding: 2px 8px; border-radius: 999px; white-space: nowrap;
        }
        .rec-acclaimed { background: rgba(16,185,129,0.2); color: #6ee7b7; border: 1px solid rgba(16,185,129,0.35); }
        .rec-positive { background: rgba(52,211,153,0.16); color: #a7f3d0; border: 1px solid rgba(52,211,153,0.3); }
        .rec-mixed { background: rgba(245,165,36,0.18); color: #fcd34d; border: 1px solid rgba(245,165,36,0.35); }
        .rec-divisive { background: rgba(249,115,22,0.2); color: #fdba74; border: 1px solid rgba(249,115,22,0.35); }
        .rec-negative { background: rgba(239,68,68,0.2); color: #fca5a5; border: 1px solid rgba(239,68,68,0.35); }
        .rec-columns { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px; }

        /* Mini poster grids (Remakes & Person Filmography) */
        .mini-poster-grid {
          display: grid; grid-template-columns: repeat(auto-fill, minmax(126px, 1fr)); gap: 12px; margin-top: 8px;
        }
        .mini-poster-tile {
          border: 1px solid var(--border); background: var(--surface); border-radius: 12px;
          padding: 6px; text-align: left; cursor: pointer; display: flex; flex-direction: column; gap: 5px;
          color: inherit; transition: border-color 0.15s, transform 0.15s;
        }
        .mini-poster-tile:hover { border-color: rgba(255,255,255,0.25); transform: translateY(-1px); }
        .mini-poster-wrap {
          position: relative; width: 100%; aspect-ratio: 2 / 3; border-radius: 8px;
          overflow: hidden; background: rgba(255,255,255,0.05);
        }
        .mini-poster-wrap img { width: 100%; height: 100%; object-fit: cover; display: block; }
        .mini-ring { position: absolute; top: 5px; left: 5px; }
        .watched-tag {
          position: absolute; bottom: 5px; right: 5px; background: rgba(11,13,18,0.82); color: #6ee7b7;
          border: 1px solid rgba(110,231,183,0.4); border-radius: 999px; width: 22px; height: 22px;
          display: grid; place-items: center; font-size: 11px; font-weight: 700;
        }
        .mini-poster-title {
          font-size: 12px; font-weight: 600; color: #fff; line-height: 1.25;
          display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
        }
        .mini-poster-sub { font-size: 11px; color: var(--muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

        /* Person 25/75 Dossier Dialog */
        .person-shell { max-width: 1080px; }
        .person-grid { display: flex; flex: 1; min-height: 0; }
        .person-dossier {
          width: 280px; flex: 0 0 280px; background: var(--dossier); border-right: 1px solid var(--border);
          padding: 16px; overflow-y: auto; display: flex; flex-direction: column; gap: 12px;
        }
        .dossier-photo {
          position: relative; width: 100%; aspect-ratio: 3 / 4; border-radius: 14px;
          overflow: hidden; background: #181d2a; border: 1px solid var(--border);
        }
        .dossier-photo img { width: 100%; height: 100%; object-fit: cover; display: block; }
        .dept-pill {
          position: absolute; bottom: 8px; left: 8px; font-size: 10px; font-weight: 700;
          padding: 3px 8px; border-radius: 999px; background: rgba(11,13,18,0.82); color: #fff;
          border: 1px solid rgba(255,255,255,0.14);
        }
        .dossier-name { margin: 0; font-size: 20px; font-weight: 700; color: #fff; letter-spacing: -0.02em; }
        .dossier-life { margin: 0; font-size: 12px; color: var(--muted); line-height: 1.4; }
        .affinity-stats { display: flex; flex-wrap: wrap; gap: 6px; }
        .dossier-bio-wrap { display: flex; flex-direction: column; gap: 6px; }
        .dossier-bio {
          margin: 0; font-size: 12px; line-height: 1.5; color: rgba(231,233,238,0.75);
          display: -webkit-box; -webkit-line-clamp: 5; -webkit-box-orient: vertical; overflow: hidden;
        }
        .dossier-bio.expanded { display: block; -webkit-line-clamp: unset; }
        .person-films { flex: 1; min-width: 0; display: flex; flex-direction: column; padding: 16px 20px; overflow-y: auto; }
        .person-films-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; margin-bottom: 12px; }
        .person-films-head h3 { margin: 0; font-size: 17px; font-weight: 700; color: #fff; }
        .count-muted { color: var(--muted); font-weight: 500; }

        /* Photo Lightbox */
        .lightbox-backdrop {
          position: fixed; inset: 0; z-index: 70; background: rgba(0,0,0,0.88);
          backdrop-filter: blur(6px); display: flex; align-items: center; justify-content: center; padding: 20px;
        }
        .lightbox-card {
          position: relative; background: var(--dialog); border: 1px solid var(--border);
          border-radius: 18px; overflow: hidden; max-width: 440px; width: 100%;
          box-shadow: 0 28px 80px rgba(0,0,0,0.85);
        }
        .lightbox-close { position: absolute; top: 10px; right: 10px; z-index: 2; }
        .lightbox-img { width: 100%; max-height: 68vh; object-fit: cover; display: block; background: #0e1118; }
        .lightbox-foot {
          padding: 14px 16px; display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap;
        }
        .lightbox-name { font-size: 16px; font-weight: 700; color: #fff; }
        .lightbox-role { font-size: 12px; color: var(--muted); margin-top: 2px; }

        .toast {
          position: fixed; bottom: 20px; right: 20px; z-index: 80; padding: 10px 16px;
          border-radius: 12px; font-size: 13px; font-weight: 550;
          background: var(--menu); border: 1px solid rgba(255,255,255,0.14); color: #fff;
          box-shadow: 0 12px 32px rgba(0,0,0,0.55);
        }
        .toast.err { background: #7f1d1d; border-color: rgba(248,113,113,0.4); }

        /* Multi-select & bulk quick actions */
        .page-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
        .person-films-controls { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
        .select-toggle-btn {
          display: inline-flex; align-items: center; gap: 6px;
          padding: 6px 11px; border-radius: 9px; font-size: 12px; font-weight: 600;
          border: 1px solid rgba(255,255,255,0.16); background: rgba(255,255,255,0.05);
          color: rgba(255,255,255,0.82); cursor: pointer; transition: all 0.15s;
        }
        .select-toggle-btn:hover { border-color: rgba(255,255,255,0.32); background: rgba(255,255,255,0.1); color: #fff; }
        .select-toggle-btn.active { border-color: rgba(245,165,36,0.65); background: rgba(245,165,36,0.16); color: #fcd34d; }
        .select-toggle-icon { font-size: 13px; line-height: 1; }
        .poster-card.selecting, .mini-poster-tile.selecting { user-select: none; }
        .poster-card.selecting { opacity: 0.88; }
        .poster-card.selecting:hover, .poster-card.selected { opacity: 1; }
        .poster-card.selected { box-shadow: 0 0 0 2px var(--accent, #f5a524); border-color: var(--accent, #f5a524); }
        .mini-poster-tile.selected .mini-poster-wrap { box-shadow: 0 0 0 2px var(--accent, #f5a524); }
        .select-check {
          position: absolute; top: 8px; left: 8px; z-index: 6;
          width: 24px; height: 24px; border-radius: 999px;
          display: flex; align-items: center; justify-content: center;
          font-size: 13px; font-weight: 800; line-height: 1;
          border: 2px solid rgba(255,255,255,0.85); background: rgba(0,0,0,0.65);
          color: transparent; transition: all 0.15s;
        }
        .select-check.sm { width: 20px; height: 20px; top: 6px; left: 6px; font-size: 11px; }
        .select-check.checked { border-color: var(--accent, #f5a524); background: var(--accent, #f5a524); color: #000; transform: scale(1.06); }
        .bulk-bar-wrap.fixed {
          position: fixed; bottom: 16px; left: 50%; transform: translateX(-50%);
          z-index: 45; width: min(760px, calc(100% - 24px));
        }
        .bulk-bar-wrap.sticky {
          position: sticky; bottom: 10px; z-index: 15;
          margin: 14px auto 0; width: 100%; max-width: 680px;
        }
        .bulk-rate-pop {
          display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 7px;
          margin-bottom: 8px; padding: 9px 12px; border-radius: 14px;
          background: rgba(18, 21, 31, 0.96); border: 1px solid rgba(255,255,255,0.16);
          box-shadow: 0 12px 32px rgba(0,0,0,0.6); backdrop-filter: blur(10px);
        }
        .bulk-rate-lbl { font-size: 12px; color: rgba(255,255,255,0.65); margin-right: 4px; }
        .bulk-rate-btn {
          padding: 6px 10px; border-radius: 8px; font-size: 12px; font-weight: 600;
          cursor: pointer; border: 1px solid transparent; transition: all 0.15s;
        }
        .bulk-rate-btn.loved { border-color: rgba(52,211,153,0.4); background: rgba(16,185,129,0.16); color: #6ee7b7; }
        .bulk-rate-btn.liked { border-color: rgba(251,191,36,0.4); background: rgba(245,158,11,0.16); color: #fcd34d; }
        .bulk-rate-btn.okay { border-color: rgba(56,189,248,0.4); background: rgba(14,165,233,0.16); color: #7dd3fc; }
        .bulk-rate-btn.disliked { border-color: rgba(251,113,133,0.4); background: rgba(244,63,94,0.16); color: #fda4af; }
        .bulk-bar {
          display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px;
          padding: 10px 14px; border-radius: 16px;
          background: rgba(18, 21, 31, 0.96); border: 1px solid rgba(255,255,255,0.16);
          box-shadow: 0 14px 36px rgba(0,0,0,0.65); backdrop-filter: blur(12px);
        }
        .bulk-left, .bulk-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
        .bulk-count {
          padding: 3px 10px; border-radius: 999px; font-size: 12px; font-weight: 700;
          background: rgba(245,165,36,0.2); color: #fcd34d;
        }
        .bulk-link {
          background: transparent; border: none; color: rgba(255,255,255,0.72);
          font-size: 12px; font-weight: 500; padding: 4px 8px; border-radius: 6px; cursor: pointer;
        }
        .bulk-link:hover { background: rgba(255,255,255,0.1); color: #fff; }
        .bulk-btn {
          padding: 6px 10px; border-radius: 8px; font-size: 12px; font-weight: 600;
          border: 1px solid rgba(255,255,255,0.16); background: rgba(255,255,255,0.08);
          color: #fff; cursor: pointer; transition: all 0.15s;
        }
        .bulk-btn:hover:not(:disabled) { background: rgba(255,255,255,0.16); }
        .bulk-btn.active { border-color: rgba(245,165,36,0.65); background: rgba(245,165,36,0.22); color: #fcd34d; }
        .bulk-btn.amber { border-color: rgba(251,191,36,0.35); background: rgba(245,158,11,0.14); color: #fde68a; }
        .bulk-btn.rose { border-color: rgba(251,113,133,0.35); background: rgba(244,63,94,0.14); color: #fecdd3; }
        .bulk-btn.sky { border-color: rgba(56,189,248,0.35); background: rgba(14,165,233,0.14); color: #bae6fd; }
        .bulk-btn:disabled, .bulk-link:disabled, .bulk-rate-btn:disabled { opacity: 0.4; cursor: not-allowed; }
        .bulk-close {
          width: 28px; height: 28px; border-radius: 8px; border: none;
          background: transparent; color: rgba(255,255,255,0.55); cursor: pointer; font-size: 13px;
        }
        .bulk-close:hover { background: rgba(255,255,255,0.1); color: #fff; }

        .mobile-only { display: none; }
        .desktop-only { display: grid; }

        @media (max-width: 767px) {
          .sidebar-rail { display: none; }
          .top-bar { padding: 12px 14px 0; }
          .content { padding: 14px 14px 32px; }
          .poster-grid {
            grid-template-columns: repeat(auto-fill, minmax(135px, 1fr));
            gap: 12px;
          }
          .poster-info { padding: 8px 9px 10px; }
          .poster-title { font-size: 13px; }
          .mini-poster-grid {
            grid-template-columns: repeat(auto-fill, minmax(105px, 1fr));
            gap: 10px;
          }
          .dialog-shell { height: 92vh; max-width: 100%; }
          .dialog-split { flex-direction: column; }
          .dialog-rail {
            width: 100%; flex: 0 0 auto; flex-direction: row; overflow-x: auto;
            border-right: none; border-bottom: 1px solid var(--border); padding: 8px 12px;
          }
          .rail-tab { width: auto; white-space: nowrap; }
          .person-grid { flex-direction: column; overflow-y: auto; }
          .person-dossier { width: 100%; flex: 0 0 auto; border-right: none; border-bottom: 1px solid var(--border); }
          .dossier-photo { width: 140px; }
          .person-films { overflow-y: visible; }
          .mobile-only { display: grid; }
          .desktop-only { display: none; }
        }
        @media (max-width: 340px) {
          .poster-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 10px;
          }
        }
      </style>

      <div class="shell">
        ${showRail ? `<aside class="sidebar-rail">${this._renderSidebar(false)}</aside>` : ""}

        <div class="main-col">
          ${
            !showRail
              ? `<header class="top-bar">
                  ${
                    this._narrow
                      ? `<button class="icon-btn" data-action="ha-menu" title="Home Assistant menu" aria-label="Home Assistant menu">≡</button>`
                      : ""
                  }
                  <button class="icon-btn" data-action="${this._narrow ? "open-drawer" : "expand-sidebar"}" title="Open menu" aria-label="Open menu">☰</button>
                  <div class="brand-lockup" data-tab="top">
                    ${LOGO_SVG}
                    <span class="brand-name">iWantToWatch</span>
                  </div>
                </header>`
              : ""
          }

          <main class="content">
            <div class="page-head">
              <h1>${tabHeading}</h1>
              ${list.length > 0 ? this._renderSelectBtn("main") : ""}
            </div>

            ${this._error ? `<div class="banner">${this._esc(this._error)}</div>` : ""}

            ${
              this._tab === "top"
                ? `<div class="filter-bar">
                    <div class="segmented">
                      <button class="seg-btn ${this._filterAvail === "all" ? "active" : ""}" data-filter-avail="all">All</button>
                      <button class="seg-btn ${this._filterAvail === "jellyfin" ? "active" : ""}" data-filter-avail="jellyfin">On Jellyfin</button>
                      <button class="seg-btn ${this._filterAvail === "streaming" ? "active" : ""}" data-filter-avail="streaming">Streaming</button>
                    </div>
                    <select data-action="min-match" aria-label="Minimum match">
                      <option value="0" ${this._filterMinMatch === 0 ? "selected" : ""}>Min Match: Any</option>
                      <option value="70" ${this._filterMinMatch === 70 ? "selected" : ""}>70%+ Match</option>
                      <option value="80" ${this._filterMinMatch === 80 ? "selected" : ""}>80%+ Match</option>
                      <option value="85" ${this._filterMinMatch === 85 ? "selected" : ""}>85%+ Match</option>
                      <option value="90" ${this._filterMinMatch === 90 ? "selected" : ""}>90%+ Match</option>
                    </select>
                  </div>`
                : ""
            }

            ${
              this._tab === "search"
                ? `<form class="search-bar" id="search-form">
                    <input type="text" name="query" placeholder="Search movies…" value="${this._esc(this._searchQuery)}" />
                    <input type="number" name="year" placeholder="Year" value="${this._esc(this._searchYear)}" />
                    <button class="btn-accent" type="submit" ${this._searching ? "disabled" : ""}>
                      ${this._searching ? "Searching…" : "Search"}
                    </button>
                  </form>`
                : ""
            }

            ${
              this._tab === "ask"
                ? `<form class="search-bar" id="ask-form">
                    <input type="text" name="ask" placeholder="e.g. a tense thriller under 2 hours…" value="${this._esc(this._askQuery)}" />
                    <label class="check-label">
                      <input type="checkbox" name="avail" ${this._askAvailableOnly ? "checked" : ""} />
                      Available only
                    </label>
                    <button class="btn-accent" type="submit" ${this._asking ? "disabled" : ""}>
                      ${this._asking ? "Asking AI…" : "Ask AI"}
                    </button>
                  </form>`
                : ""
            }

            ${
              this._loading && !this._feed
                ? `<div class="empty">Loading movies from iWantToWatch…</div>`
                : list.length === 0
                  ? `<div class="empty">${
                      this._tab === "search"
                        ? "Search for any movie to view match score, cast, trailer, audience reception, or request in Radarr."
                        : this._tab === "ask"
                          ? "Ask AI in plain English to pick movies from your feed."
                          : "No movies match the current filter."
                    }</div>`
                  : `<section class="poster-grid">${list.map((m) => this._renderPosterCard(m)).join("")}</section>`
            }
          </main>
        </div>
      </div>

      ${this._renderBulkBar("main", list)}

      ${
        this._drawerOpen
          ? `<div class="drawer-backdrop" data-action="close-drawer">
              <aside class="drawer-panel" id="drawer-panel">${this._renderSidebar(true)}</aside>
            </div>`
          : ""
      }

      ${this._renderTitleModal()}
      ${this._renderPersonModal()}
      ${this._renderLightbox()}
      ${this._toast ? `<div class="toast ${this._toast.isError ? "err" : ""}">${this._esc(this._toast.text)}</div>` : ""}
    `;

    this._bindEvents();
  }

  _bindEvents() {
    const root = this.shadowRoot;

    root.querySelectorAll("[data-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this._tab = btn.dataset.tab;
        this._drawerOpen = false;
        this._render();
      });
    });

    root.querySelectorAll("[data-filter-avail]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this._filterAvail = btn.dataset.filterAvail;
        this._render();
      });
    });

    const minMatchSel = root.querySelector('[data-action="min-match"]');
    if (minMatchSel) {
      minMatchSel.addEventListener("change", (e) => {
        this._filterMinMatch = Number(e.target.value);
        this._render();
      });
    }

    const haMenuBtn = root.querySelector('[data-action="ha-menu"]');
    if (haMenuBtn) {
      haMenuBtn.addEventListener("click", () => {
        this.dispatchEvent(new CustomEvent("hass-toggle-menu", { bubbles: true, composed: true }));
      });
    }

    const collapseBtn = root.querySelector('[data-action="collapse-sidebar"]');
    if (collapseBtn) collapseBtn.addEventListener("click", () => this._setSidebarCollapsed(true));

    const expandBtn = root.querySelector('[data-action="expand-sidebar"]');
    if (expandBtn) expandBtn.addEventListener("click", () => this._setSidebarCollapsed(false));

    const openDrawerBtn = root.querySelector('[data-action="open-drawer"]');
    if (openDrawerBtn) {
      openDrawerBtn.addEventListener("click", () => {
        this._drawerOpen = true;
        this._render();
      });
    }

    const drawerPanel = root.getElementById("drawer-panel");
    if (drawerPanel) drawerPanel.addEventListener("click", (e) => e.stopPropagation());

    root.querySelectorAll('[data-action="close-drawer"]').forEach((el) => {
      el.addEventListener("click", () => {
        this._drawerOpen = false;
        this._render();
      });
    });

    root.querySelectorAll('[data-action="refresh"]').forEach((btn) => {
      btn.addEventListener("click", () => this._loadFeed());
    });

    root.querySelectorAll('[data-action="entry"]').forEach((sel) => {
      sel.addEventListener("change", (e) => {
        this._entryId = e.target.value;
        this._searchResults = [];
        this._askResults = [];
        this._loadFeed();
      });
    });

    const searchForm = root.getElementById("search-form");
    if (searchForm) {
      const qInput = searchForm.querySelector('input[name="query"]');
      const yInput = searchForm.querySelector('input[name="year"]');
      qInput.addEventListener("input", (e) => { this._searchQuery = e.target.value; });
      yInput.addEventListener("input", (e) => { this._searchYear = e.target.value; });
      searchForm.addEventListener("submit", (e) => {
        e.preventDefault();
        this._runSearch();
      });
    }

    const askForm = root.getElementById("ask-form");
    if (askForm) {
      const aInput = askForm.querySelector('input[name="ask"]');
      const availCheck = askForm.querySelector('input[name="avail"]');
      aInput.addEventListener("input", (e) => { this._askQuery = e.target.value; });
      availCheck.addEventListener("change", (e) => { this._askAvailableOnly = e.target.checked; });
      askForm.addEventListener("submit", (e) => {
        e.preventDefault();
        this._runAsk();
      });
    }

    root.querySelectorAll('[data-action="detail"]').forEach((el) => {
      el.addEventListener("click", () => this._openDetail(Number(el.dataset.tmdb)));
    });

    root.querySelectorAll('[data-action="open-related"]').forEach((el) => {
      el.addEventListener("click", () => this._openDetail(Number(el.dataset.tmdb), { pushHistory: true }));
    });

    const activeModal = root.getElementById("active-modal");
    if (activeModal) activeModal.addEventListener("click", (e) => e.stopPropagation());

    root.querySelectorAll('[data-action="close-modal"]').forEach((el) => {
      el.addEventListener("click", () => this._closeTopModal());
    });

    root.querySelectorAll('[data-action="modal-back"]').forEach((el) => {
      el.addEventListener("click", () => this._goBackModal());
    });

    root.querySelectorAll("[data-detail-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this._detailTab = btn.dataset.detailTab;
        this._render();
      });
    });

    root.querySelectorAll('[data-action="gen-reception"]').forEach((btn) => {
      btn.addEventListener("click", () => {
        this._generateReception(Number(btn.dataset.tmdb), btn.dataset.force === "true");
      });
    });

    root.querySelectorAll('[data-action="person"]').forEach((el) => {
      el.addEventListener("click", (e) => {
        e.stopPropagation();
        this._openPerson(Number(el.dataset.personId), { pushHistory: true });
      });
    });

    root.querySelectorAll('[data-action="lightbox"]').forEach((el) => {
      el.addEventListener("click", (e) => {
        e.stopPropagation();
        this._lightbox = {
          id: Number(el.dataset.personId),
          name: el.dataset.personName || "",
          role: el.dataset.personRole || "",
          profile_path: el.dataset.personPhoto || "",
        };
        this._render();
      });
    });

    const lightboxCard = root.getElementById("lightbox-card");
    if (lightboxCard) lightboxCard.addEventListener("click", (e) => e.stopPropagation());

    root.querySelectorAll('[data-action="close-lightbox"]').forEach((el) => {
      el.addEventListener("click", () => {
        this._lightbox = null;
        this._render();
      });
    });

    root.querySelectorAll('[data-action="lightbox-person"]').forEach((el) => {
      el.addEventListener("click", () => {
        const pid = Number(el.dataset.personId);
        this._lightbox = null;
        this._openPerson(pid, { pushHistory: true });
      });
    });

    root.querySelectorAll('[data-action="toggle-bio"]').forEach((el) => {
      el.addEventListener("click", () => {
        this._personBioExpanded = !this._personBioExpanded;
        this._render();
      });
    });

    root.querySelectorAll("[data-person-filter]").forEach((el) => {
      el.addEventListener("click", () => {
        this._personRoleFilter = el.dataset.personFilter;
        this._render();
      });
    });

    root.querySelectorAll('[data-action="shortlist"]').forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        this._toggleShortlist(Number(btn.dataset.tmdb), btn.dataset.in === "true");
      });
    });

    root.querySelectorAll('[data-action="radarr"]').forEach((btn) => {
      btn.addEventListener("click", () => this._requestRadarr(Number(btn.dataset.tmdb)));
    });

    root.querySelectorAll('[data-action="react"]').forEach((btn) => {
      btn.addEventListener("click", () => {
        const reaction = btn.dataset.reaction || null;
        this._setReaction(Number(btn.dataset.tmdb), reaction, true);
      });
    });

    root.querySelectorAll('[data-action="clear-react"]').forEach((btn) => {
      btn.addEventListener("click", () => {
        this._setReaction(Number(btn.dataset.tmdb), null, false);
      });
    });

    const visibleIdsForScope = (scope) => {
      const seen = new Set();
      const ids = [];
      root.querySelectorAll(`[data-action="select-card"][data-scope="${scope}"]`).forEach((el) => {
        const id = Number(el.dataset.tmdb);
        if (!Number.isNaN(id) && !seen.has(id)) {
          seen.add(id);
          ids.push(id);
        }
      });
      return ids;
    };

    root.querySelectorAll('[data-action="toggle-select"]').forEach((btn) => {
      btn.addEventListener("click", () => this._toggleSelectMode(btn.dataset.scope || "main"));
    });

    root.querySelectorAll('[data-action="select-card"]').forEach((el) => {
      el.addEventListener("click", (e) => {
        e.stopPropagation();
        const scope = el.dataset.scope || "main";
        this._toggleSelectItem(Number(el.dataset.tmdb), visibleIdsForScope(scope), e.shiftKey, scope);
      });
    });

    root.querySelectorAll('[data-action="bulk-select-all"]').forEach((btn) => {
      btn.addEventListener("click", () => {
        const scope = btn.dataset.scope || "main";
        this._toggleSelectAll(visibleIdsForScope(scope), scope);
      });
    });

    root.querySelectorAll('[data-action="bulk-clear"]').forEach((btn) => {
      btn.addEventListener("click", () => this._clearSelection(btn.dataset.scope || "main"));
    });

    root.querySelectorAll('[data-action="bulk-close"]').forEach((btn) => {
      btn.addEventListener("click", () => this._exitSelectMode(btn.dataset.scope || "main"));
    });

    root.querySelectorAll('[data-action="bulk-rate-toggle"]').forEach((btn) => {
      btn.addEventListener("click", () => {
        const scope = btn.dataset.scope || "main";
        if (scope === "person") this._personBulkRateOpen = !this._personBulkRateOpen;
        else this._bulkRateOpen = !this._bulkRateOpen;
        this._render();
      });
    });

    root.querySelectorAll('[data-action="bulk-rate"]').forEach((btn) => {
      btn.addEventListener("click", () => {
        this._runBatchReaction(btn.dataset.reaction, btn.dataset.scope || "main");
      });
    });

    root.querySelectorAll('[data-action="bulk-shortlist"]').forEach((btn) => {
      btn.addEventListener("click", () => {
        this._runBatchShortlist(btn.dataset.save === "true", btn.dataset.scope || "main");
      });
    });

    root.querySelectorAll('[data-action="bulk-mark"]').forEach((btn) => {
      btn.addEventListener("click", () => {
        this._runBatchMarkDeclutter(btn.dataset.marked === "true", btn.dataset.scope || "main");
      });
    });

    root.querySelectorAll('[data-action="bulk-radarr"]').forEach((btn) => {
      btn.addEventListener("click", () => {
        this._runBatchRadarr(btn.dataset.scope || "main");
      });
    });
  }
}

customElements.define("iwanttowatch-panel", IWantToWatchPanel);
