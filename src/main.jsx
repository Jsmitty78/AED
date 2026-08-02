import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import {
  AlarmClock,
  BadgeCheck,
  Box,
  ChevronDown,
  CircleAlert,
  Crosshair,
  ExternalLink,
  LocateFixed,
  MapPinned,
  Navigation,
  Phone,
  Search,
  ShieldCheck,
  Siren,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { AED_LOCATIONS, CITY_LABELS, SOURCE_LINKS, distanceKm, sortByDistance } from "./aedData.js";
import "./styles.css";

const MAP_STYLE = "https://tiles.openfreemap.org/styles/liberty";
const CENTER = [135.585, 34.817];

const accessMeta = {
  "24h": { ja: "24時間", en: "24 hours", className: "access-24h" },
  limited: { ja: "時間制限あり", en: "Limited hours", className: "access-limited" },
  unknown: { ja: "要確認", en: "Confirm access", className: "access-unknown" },
};

function createMarkerElement(location, selected) {
  const marker = document.createElement("button");
  marker.type = "button";
  marker.className = `aed-marker ${location.access === "24h" ? "is-24h" : ""} ${selected ? "is-selected" : ""}`;
  marker.setAttribute("aria-label", `${location.nameJa} AED`);
  marker.innerHTML = '<span class="marker-heart">♥</span><span class="marker-aed">AED</span>';
  return marker;
}

function formatDistance(km) {
  if (km < 1) return `${Math.round(km * 1000)} m`;
  return `${km.toFixed(1)} km`;
}

function openMapUrl(provider, location, userLocation) {
  const destination = `${location.lat},${location.lng}`;
  if (provider === "apple") {
    const origin = userLocation ? `&saddr=${userLocation.lat},${userLocation.lng}` : "";
    return `https://maps.apple.com/?daddr=${destination}${origin}&dirflg=w`;
  }
  const origin = userLocation ? `&origin=${userLocation.lat},${userLocation.lng}` : "";
  return `https://www.google.com/maps/dir/?api=1&destination=${destination}${origin}&travelmode=walking`;
}

function useAlarm() {
  const [active, setActive] = useState(false);
  const audioRef = useRef(null);
  const timerRef = useRef(null);

  const beep = useCallback(() => {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    const ctx = audioRef.current || new AudioContext();
    audioRef.current = ctx;
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(880, ctx.currentTime);
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.14, ctx.currentTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.32);
    oscillator.connect(gain);
    gain.connect(ctx.destination);
    oscillator.start();
    oscillator.stop(ctx.currentTime + 0.34);
    navigator.vibrate?.([120, 80, 120]);
  }, []);

  const stop = useCallback(() => {
    clearInterval(timerRef.current);
    timerRef.current = null;
    setActive(false);
  }, []);

  const toggle = useCallback(() => {
    if (active) {
      stop();
      return;
    }
    beep();
    timerRef.current = setInterval(beep, 4500);
    setActive(true);
  }, [active, beep, stop]);

  useEffect(() => stop, [stop]);
  return { active, toggle, stop };
}

function StatusPill({ access, compact = false }) {
  const meta = accessMeta[access];
  return (
    <span className={`status-pill ${meta.className} ${compact ? "compact" : ""}`}>
      <span className="status-dot" />
      {meta.ja}<span className="status-en">{meta.en}</span>
    </span>
  );
}

function App() {
  const mapNode = useRef(null);
  const mapRef = useRef(null);
  const markersRef = useRef([]);
  const userMarkerRef = useRef(null);
  const [city, setCity] = useState("all");
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState(AED_LOCATIONS[0].id);
  const [userLocation, setUserLocation] = useState(null);
  const [locationError, setLocationError] = useState("");
  const [is3d, setIs3d] = useState(false);
  const [emergencyOpen, setEmergencyOpen] = useState(false);
  const [listOpen, setListOpen] = useState(false);
  const { active: alarmActive, toggle: toggleAlarm, stop: stopAlarm } = useAlarm();

  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    const matches = AED_LOCATIONS.filter((location) => {
      const cityMatch = city === "all" || location.city === city;
      const textMatch = !normalized || `${location.nameJa} ${location.nameEn} ${location.address}`.toLowerCase().includes(normalized);
      return cityMatch && textMatch;
    });
    return sortByDistance(matches, userLocation);
  }, [city, query, userLocation]);

  const selected = AED_LOCATIONS.find((location) => location.id === selectedId) || filtered[0];
  const selectedDistance = selected && userLocation ? distanceKm(userLocation, selected) : null;

  const selectLocation = useCallback((location, zoom = 17) => {
    setSelectedId(location.id);
    setListOpen(false);
    mapRef.current?.easeTo({ center: [location.lng, location.lat], zoom, pitch: is3d ? 55 : 0, duration: 750 });
  }, [is3d]);

  useEffect(() => {
    if (!mapNode.current || mapRef.current) return;
    const map = new maplibregl.Map({
      container: mapNode.current,
      style: MAP_STYLE,
      center: CENTER,
      zoom: 11.8,
      attributionControl: false,
      dragRotate: false,
      touchPitch: true,
      cooperativeGestures: false,
    });
    map.addControl(new maplibregl.AttributionControl({ compact: true }), "bottom-right");
    mapRef.current = map;

    map.on("load", () => {
      const layers = map.getStyle().layers || [];
      const labelLayer = layers.find((layer) => layer.type === "symbol" && layer.layout?.["text-field"]);
      const sourceName = Object.keys(map.getStyle().sources || {}).find((key) => key.includes("openmaptiles")) || "openmaptiles";
      if (!map.getLayer("aed-3d-buildings") && map.getSource(sourceName)) {
        map.addLayer({
          id: "aed-3d-buildings",
          source: sourceName,
          "source-layer": "building",
          type: "fill-extrusion",
          minzoom: 15,
          paint: {
            "fill-extrusion-color": ["interpolate", ["linear"], ["get", "render_height"], 0, "#d8e6e0", 50, "#9fc5b6"],
            "fill-extrusion-height": ["coalesce", ["get", "render_height"], ["get", "height"], 8],
            "fill-extrusion-base": ["coalesce", ["get", "render_min_height"], 0],
            "fill-extrusion-opacity": 0.72,
          },
          layout: { visibility: "none" },
        }, labelLayer?.id);
      }
    });

    return () => {
      markersRef.current.forEach((marker) => marker.remove());
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    markersRef.current.forEach((marker) => marker.remove());
    markersRef.current = filtered.map((location) => {
      const el = createMarkerElement(location, location.id === selectedId);
      el.addEventListener("click", () => selectLocation(location));
      return new maplibregl.Marker({ element: el, anchor: "bottom" })
        .setLngLat([location.lng, location.lat])
        .addTo(map);
    });
  }, [filtered, selectedId, selectLocation]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const apply = () => {
      if (map.getLayer("aed-3d-buildings")) {
        map.setLayoutProperty("aed-3d-buildings", "visibility", is3d ? "visible" : "none");
      }
      map.easeTo({ pitch: is3d ? 55 : 0, bearing: is3d ? -12 : 0, zoom: is3d ? Math.max(map.getZoom(), 16) : map.getZoom(), duration: 650 });
    };
    if (map.isStyleLoaded()) apply();
    else map.once("load", apply);
  }, [is3d]);

  const locateUser = useCallback(() => {
    setLocationError("");
    if (!navigator.geolocation) {
      setLocationError("この端末では位置情報を利用できません / Location unavailable");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const point = { lat: coords.latitude, lng: coords.longitude };
        setUserLocation(point);
        const map = mapRef.current;
        userMarkerRef.current?.remove();
        const el = document.createElement("div");
        el.className = "user-marker";
        userMarkerRef.current = new maplibregl.Marker({ element: el }).setLngLat([point.lng, point.lat]).addTo(map);
        map?.easeTo({ center: [point.lng, point.lat], zoom: 14.5, duration: 700 });
      },
      () => setLocationError("位置情報を許可してください / Please allow location access"),
      { enableHighAccuracy: true, timeout: 9000, maximumAge: 30000 },
    );
  }, []);

  const showNearest = () => {
    if (!userLocation) {
      locateUser();
      return;
    }
    const nearest = sortByDistance(AED_LOCATIONS, userLocation)[0];
    selectLocation(nearest, 17);
  };

  const startRoute = (provider) => {
    if (!selected) return;
    setEmergencyOpen(true);
    window.open(openMapUrl(provider, selected, userLocation), "_blank", "noopener,noreferrer");
  };

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <div className="brand-mark"><span>♥</span><b>AED</b></div>
          <div>
            <h1>AED Navi <span>North Osaka</span></h1>
            <p>茨木・吹田・高槻</p>
          </div>
        </div>
        <a className="call-119" href="tel:119" aria-label="Call 119">
          <Phone size={19} />
          <span><b>119</b><small>救急・消防</small></span>
        </a>
      </header>

      <main className="workspace">
        <aside className={`side-panel ${listOpen ? "mobile-open" : ""}`}>
          <div className="panel-head">
            <div className="search-wrap">
              <Search size={18} />
              <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="施設名・住所を検索 / Search" />
              {query && <button onClick={() => setQuery("")} aria-label="Clear search"><X size={16} /></button>}
            </div>
            <button className="close-mobile" onClick={() => setListOpen(false)} aria-label="Close list"><X /></button>
          </div>

          <div className="city-tabs" role="group" aria-label="Filter by city">
            {Object.entries(CITY_LABELS).map(([key, label]) => (
              <button key={key} className={city === key ? "active" : ""} onClick={() => setCity(key)}>
                <b>{label.ja}</b><span>{label.en}</span>
              </button>
            ))}
          </div>

          <button className="nearest-button" onClick={showNearest}>
            <LocateFixed size={19} />
            <span><b>現在地から最寄りを探す</b><small>Find the nearest AED</small></span>
          </button>
          {locationError && <p className="location-error">{locationError}</p>}

          <div className="results-head">
            <h2>AED設置地点 <span>{filtered.length}</span></h2>
            <small>{userLocation ? "距離が近い順 / Nearest first" : "地点を選択 / Select a location"}</small>
          </div>

          <div className="location-list">
            {filtered.map((location) => {
              const km = userLocation ? distanceKm(userLocation, location) : null;
              return (
                <button key={location.id} className={`location-card ${selectedId === location.id ? "selected" : ""}`} onClick={() => selectLocation(location)}>
                  <span className="small-aed">AED</span>
                  <span className="location-copy">
                    <b>{location.nameJa}</b>
                    <small>{location.nameEn}</small>
                    <span className="card-meta"><StatusPill access={location.access} compact />{km !== null && <em>{formatDistance(km)}</em>}</span>
                  </span>
                  <Navigation size={17} />
                </button>
              );
            })}
          </div>

          <p className="source-note"><ShieldCheck size={14} /> 公式情報を優先し、現地表示を確認してください。</p>
        </aside>

        <section className="map-stage">
          <div ref={mapNode} className="map" aria-label="AED locations map" />

          <div className="map-actions">
            <button className={is3d ? "active" : ""} onClick={() => setIs3d((value) => !value)}>
              <Box size={19} /><span>{is3d ? "2D" : "3D"}</span>
            </button>
            <button onClick={locateUser}><Crosshair size={20} /><span>現在地</span></button>
          </div>

          <button className="mobile-list-button" onClick={() => setListOpen(true)}>
            <MapPinned size={20} /> AED一覧 <span>{filtered.length}</span><ChevronDown size={16} />
          </button>

          {selected && (
            <article className="detail-card">
              <div className="detail-topline">
                <StatusPill access={selected.access} />
                <span className={`verified ${selected.verified ? "yes" : "pending"}`}>
                  {selected.verified ? <BadgeCheck size={15} /> : <CircleAlert size={15} />}
                  {selected.verified ? "公式情報あり" : "要追加確認"}
                </span>
              </div>
              <h2>{selected.nameJa}</h2>
              <p className="english-name">{selected.nameEn}</p>
              {selectedDistance !== null && <div className="distance-banner"><Navigation size={17} /> 現在地から約 <b>{formatDistance(selectedDistance)}</b></div>}

              <div className="detail-grid">
                <div><span>建物内の場所</span><b>{selected.placementJa}</b><small>{selected.placementEn}</small></div>
                <div><span>利用可能時間</span><b>{selected.hoursJa}</b><small>{selected.hoursEn}</small></div>
                <div className="address-row"><span>住所</span><b>{selected.address}</b></div>
              </div>

              <div className="route-buttons">
                <button className="google-route" onClick={() => startRoute("google")}><Navigation size={18} /> Google Maps</button>
                <button className="apple-route" onClick={() => startRoute("apple")}><ExternalLink size={18} /> Apple Maps</button>
              </div>
              <a className="source-link" href={SOURCE_LINKS[selected.source]} target="_blank" rel="noreferrer">情報源を確認 / Check source <ExternalLink size={13} /></a>
            </article>
          )}
        </section>
      </main>

      <button className={`emergency-fab ${alarmActive ? "alarm-on" : ""}`} onClick={() => setEmergencyOpen(true)}>
        <Siren size={22} />
        <span><b>緊急モード</b><small>Emergency mode</small></span>
      </button>

      {emergencyOpen && (
        <div className="modal-backdrop" onClick={(event) => event.target === event.currentTarget && setEmergencyOpen(false)}>
          <section className="emergency-sheet" role="dialog" aria-modal="true" aria-label="Emergency mode">
            <button className="sheet-close" onClick={() => setEmergencyOpen(false)}><X /></button>
            <div className="sheet-icon"><Siren /></div>
            <p className="eyebrow">EMERGENCY ASSIST</p>
            <h2>まず119番へ通報</h2>
            <p>Call 119 first. Put the phone on speaker, begin CPR, and ask another person to retrieve the AED.</p>
            <a className="big-call" href="tel:119"><Phone /> <span><b>119へ発信</b><small>Call emergency services</small></span></a>

            <button className={`alarm-control ${alarmActive ? "active" : ""}`} onClick={toggleAlarm}>
              {alarmActive ? <VolumeX /> : <Volume2 />}
              <span><b>{alarmActive ? "案内音を停止" : "案内音を鳴らす"}</b><small>{alarmActive ? "Stop guidance sound" : "Sound a repeating guidance alert while moving"}</small></span>
              <span className="alarm-state">{alarmActive ? "ON" : "OFF"}</span>
            </button>

            {selected && <button className="sheet-route" onClick={() => startRoute("google")}><Navigation /> <span><b>{selected.nameJa}へ向かう</b><small>Open walking directions</small></span></button>}

            <div className="future-dispatch">
              <div><AlarmClock size={18} /><b>将来の消防連携構想</b><span>Future EMS integration</span></div>
              <p>119指令室が登録済みAEDや搬送ドローンを認証・派遣する構想。いたずら防止のため、一般利用者から直接は作動できません。</p>
              <small>Concept only. Dispatch would require verified emergency-control integration and city approval.</small>
            </div>
            <button className="leave-emergency" onClick={() => { stopAlarm(); setEmergencyOpen(false); }}>緊急モードを終了 / Exit</button>
          </section>
        </div>
      )}

      <div className="safety-strip"><CircleAlert size={15} /><span>実証デモです。AEDの設置・利用時間は変わることがあります。緊急時は119番へ。</span></div>
    </div>
  );
}

createRoot(document.getElementById("root")).render(<App />);
