import React, { useEffect, useRef, useState } from 'react';
import { api } from '../lib/api.js';

// TheatreMap — fills Person 2's <TheatreMapSlot/>.
//
// Props:
//   onSelect(theatre)   called with {id,name,lat,lng,distance_km} when the user picks one
//
// Flow: browser geolocation (falls back to VITE_DEMO_LATLNG if denied) →
// GET /api/theatres/nearby → render. If VITE_GOOGLE_MAPS_API_KEY is present, lazy-load
// the Maps JS API and drop markers (click selects). If absent, degrade to a clickable
// ranked distance list so the demo runs fully offline. Maps is display-only; ranking
// is done server-side with Haversine (free).

const MAPS_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';
const DEMO_LATLNG = import.meta.env.VITE_DEMO_LATLNG || '13.0827,80.2707';

function parseDemoLatLng() {
  const [lat, lng] = DEMO_LATLNG.split(',').map(Number);
  return { lat, lng };
}

function useGeolocation() {
  const [coords, setCoords] = useState(null);
  useEffect(() => {
    if (!navigator.geolocation) {
      setCoords(parseDemoLatLng());
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      () => setCoords(parseDemoLatLng()), // denied/unavailable → demo fallback
      { timeout: 5000 }
    );
  }, []);
  return coords;
}

// Load the Google Maps JS API once (returns a shared promise).
let mapsPromise = null;
function loadMaps() {
  if (!MAPS_KEY) return Promise.reject(new Error('no maps key'));
  if (mapsPromise) return mapsPromise;
  mapsPromise = new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = `https://maps.googleapis.com/maps/api/js?key=${MAPS_KEY}`;
    s.async = true;
    s.onload = () => resolve(window.google);
    s.onerror = reject;
    document.head.appendChild(s);
  });
  return mapsPromise;
}

function MapView({ center, theatres, onSelect }) {
  const ref = useRef(null);
  useEffect(() => {
    let cancelled = false;
    loadMaps()
      .then((google) => {
        if (cancelled || !ref.current) return;
        const map = new google.maps.Map(ref.current, { center, zoom: 12 });
        new google.maps.Marker({ position: center, map, label: 'You' });
        theatres.forEach((t) => {
          const marker = new google.maps.Marker({
            position: { lat: t.lat, lng: t.lng },
            map,
            title: `${t.name} (${t.distance_km} km)`,
          });
          marker.addListener('click', () => onSelect(t));
        });
      })
      .catch(() => {
        /* falls through to list rendered by parent when key missing/failed */
      });
    return () => {
      cancelled = true;
    };
  }, [center, theatres, onSelect]);
  return <div ref={ref} style={{ width: '100%', height: 380, borderRadius: 8 }} />;
}

function ListView({ theatres, onSelect }) {
  return (
    <ul style={{ listStyle: 'none', padding: 0 }}>
      {theatres.map((t) => (
        <li key={t.id} style={{ marginBottom: 8 }}>
          <button
            onClick={() => onSelect(t)}
            style={{ textAlign: 'left', width: '100%', padding: 10, cursor: 'pointer' }}
          >
            <strong>{t.name}</strong> — {t.distance_km} km
            <br />
            <span style={{ color: '#666', fontSize: 13 }}>{t.location || `${t.lat}, ${t.lng}`}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

export default function TheatreMap({ onSelect }) {
  const coords = useGeolocation();
  const [theatres, setTheatres] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!coords) return;
    api
      .nearbyTheatres(coords.lat, coords.lng)
      .then(setTheatres)
      .catch((e) => setError(e.message));
  }, [coords]);

  if (error) return <p style={{ color: 'crimson' }}>Could not load theatres: {error}</p>;
  if (!coords || !theatres) return <p>Finding theatres near you…</p>;

  const handleSelect = (t) => onSelect?.(t);

  return (
    <div>
      {MAPS_KEY ? (
        <MapView center={coords} theatres={theatres} onSelect={handleSelect} />
      ) : (
        <ListView theatres={theatres} onSelect={handleSelect} />
      )}
    </div>
  );
}
