/* Maps for quick home delivery (website checkout and the admin's store location).
   Uses Leaflet with OpenStreetMap: free, no API key. Loaded only when a map is first opened.
   Address search and "what's at this pin" use OpenStreetMap's Nominatim service. */
(function (root) {
  "use strict";
  const LEAFLET = "https://unpkg.com/leaflet@1.9.4/dist/";
  let loading = null;
  function loadLeaflet() {
    if (root.L) return Promise.resolve(root.L);
    if (loading) return loading;
    loading = new Promise((ok, fail) => {
      const css = document.createElement("link");
      css.rel = "stylesheet"; css.href = LEAFLET + "leaflet.css"; css.crossOrigin = "";
      css.integrity = "sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=";
      document.head.appendChild(css);
      const s = document.createElement("script");
      s.src = LEAFLET + "leaflet.js"; s.crossOrigin = ""; s.integrity = "sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=";
      s.onload = () => ok(root.L);
      s.onerror = () => { loading = null; fail(new Error("The map couldn't load. Check your internet connection and try again.")); };
      document.head.appendChild(s);
    });
    return loading;
  }

  // straight-line distance in km between two points
  function km(a, b) {
    const R = 6371, rad = Math.PI / 180;
    const dLat = (b.lat - a.lat) * rad, dLng = (b.lng - a.lng) * rad;
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  }

  const NOM = "https://nominatim.openstreetmap.org/";
  async function search(q, near) {
    const p = new URLSearchParams({ q, format: "jsonv2", addressdetails: "1", limit: "6", countrycodes: "in" });
    if (near) { const d = 0.15; p.set("viewbox", `${near.lng - d},${near.lat + d},${near.lng + d},${near.lat - d}`); }
    const r = await fetch(NOM + "search?" + p, { headers: { "Accept-Language": "en" } });
    if (!r.ok) throw new Error("Address search isn't available right now. Move the pin on the map instead.");
    return (await r.json()).map((x) => ({ lat: +x.lat, lng: +x.lon, label: x.display_name, address: x.address || {} }));
  }
  async function reverse(pt) {
    try {
      const r = await fetch(`${NOM}reverse?format=jsonv2&addressdetails=1&zoom=18&lat=${pt.lat}&lon=${pt.lng}`, { headers: { "Accept-Language": "en" } });
      if (!r.ok) return null;
      const x = await r.json();
      return { label: x.display_name || "", address: x.address || {} };
    } catch { return null; }
  }
  // the parts of an OpenStreetMap address that fit our form
  function formParts(a) {
    a = a || {};
    return {
      pin: (a.postcode || "").replace(/\D/g, "").slice(0, 6),
      city: a.city || a.town || a.village || a.city_district || a.county || "",
      state: a.state || "",
      area: [a.road, a.neighbourhood || a.suburb || a.quarter].filter(Boolean).join(", "),
    };
  }

  function myLocation() {
    return new Promise((ok, fail) => {
      if (!navigator.geolocation) return fail(new Error("This browser can't share your location. Search your address or move the pin."));
      navigator.geolocation.getCurrentPosition(
        (p) => ok({ lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy }),
        (e) => fail(new Error(e.code === 1 ? "Location permission was blocked. Allow it in the browser, or search your address." : "Couldn't get your location. Search your address or move the pin.")),
        { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 });
    });
  }

  /* A map with one draggable pin. Options: center {lat,lng}, pin {lat,lng} (optional),
     store {lat,lng} + radiusKm to draw the delivery area, onMove(point) after the pin moves. */
  async function pinMap(el, o) {
    const L = await loadLeaflet();
    const map = L.map(el, { zoomControl: true, attributionControl: true }).setView(o.pin || o.center, o.pin ? 16 : 13);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "© OpenStreetMap" }).addTo(map);
    let area = null, shop = null;
    const drawStore = (store, radiusKm) => {
      if (area) area.remove(); if (shop) shop.remove();
      if (!store) return;
      area = L.circle(store, { radius: radiusKm * 1000, color: "#22c55e", weight: 2, fillColor: "#22c55e", fillOpacity: 0.07 }).addTo(map);
      shop = L.circleMarker(store, { radius: 7, color: "#fff", weight: 2, fillColor: "#175893", fillOpacity: 1 }).addTo(map).bindTooltip("JB Sports store");
    };
    drawStore(o.store, o.radiusKm || 10);
    const pin = L.marker(o.pin || o.center, { draggable: true, autoPan: true, opacity: o.pin ? 1 : 0.85 }).addTo(map);
    const moved = () => o.onMove && o.onMove(pin.getLatLng());
    pin.on("dragend", moved);
    map.on("click", (e) => { pin.setLatLng(e.latlng); moved(); });
    setTimeout(() => map.invalidateSize(), 60);
    return {
      map,
      set(pt, zoom) { pin.setLatLng(pt); map.setView(pt, zoom || Math.max(map.getZoom(), 16)); moved(); },
      get: () => pin.getLatLng(),
      area(store, radiusKm) { drawStore(store, radiusKm); },
      fit() { if (area) map.fitBounds(area.getBounds(), { padding: [12, 12] }); },
      resize: () => map.invalidateSize(),
    };
  }

  root.JBMap = { loadLeaflet, km, search, reverse, formParts, myLocation, pinMap };
})(window);
