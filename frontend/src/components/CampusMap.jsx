import { Fragment, useEffect, useRef, useState } from 'react';
import {
  CircleMarker,
  GeoJSON,
  MapContainer,
  Marker,
  Polyline,
  Popup,
  TileLayer,
  Tooltip,
  useMap,
  useMapEvents
} from 'react-leaflet';
import L from 'leaflet';

const UBB_CENTER = { lat: -2.0709276, lng: 106.0787598 };
const GOOGLE_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY?.trim() || '';
const OSM_TILES = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
const ESRI_IMAGERY_TILES = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
const ESRI_LABEL_TILES = 'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}';

const buildingIcon = L.divIcon({
  className: 'building-pin-wrap',
  html: '<span class="building-pin"><i></i></span>',
  iconSize: [32, 38],
  iconAnchor: [16, 34]
});

function loadGoogleMapsApi(apiKey) {
  if (window.google?.maps?.Map) return Promise.resolve(window.google.maps);
  if (window.campusNavGoogleMapsPromise) return window.campusNavGoogleMapsPromise;

  window.campusNavGoogleMapsPromise = new Promise((resolve, reject) => {
    let settled = false;
    const finish = (error) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timeout);
      if (error) reject(error);
      else resolve(window.google.maps);
    };
    const timeout = window.setTimeout(
      () => finish(new Error('Google Maps tidak merespons.')),
      15000
    );
    const script = document.createElement('script');
    script.async = true;
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&libraries=places,geometry&v=weekly`;
    script.onload = () => {
      if (window.google?.maps?.Map) finish();
      else finish(new Error('Google Maps JavaScript API tidak tersedia.'));
    };
    script.onerror = () => finish(new Error('Google Maps gagal dimuat.'));
    window.gm_authFailure = () => finish(new Error('Google Maps menolak API key atau referrer ini.'));
    document.head.appendChild(script);
  });

  return window.campusNavGoogleMapsPromise;
}

function formatDistance(meters) {
  return meters >= 1000 ? `${(meters / 1000).toFixed(1)} km` : `${Math.round(meters)} m`;
}

function MapClick({ onPick }) {
  useMapEvents({
    click(event) {
      if (onPick) onPick(event.latlng);
    }
  });
  return null;
}

function Recenter({ location, focus }) {
  const map = useMap();
  useEffect(() => {
    if (focus) map.flyTo([focus.lat, focus.lng], 17, { duration: 0.6 });
  }, [map, focus]);
  useEffect(() => {
    if (location) map.flyTo([location.latitude, location.longitude], Math.max(map.getZoom(), 17), { duration: 0.7 });
  }, [map, location]);
  return null;
}

export default function CampusMap({
  buildings = [],
  rooms = [],
  allRooms = [],
  location,
  isSimulatedLocation = false,
  selectedRoom,
  onSelectRoom,
  onSelectBuilding,
  onRouteRoom,
  onClearRoute,
  routeTarget,
  focus = UBB_CENTER,
  onPick
}) {
  const [provider, setProvider] = useState(GOOGLE_KEY ? 'loading' : 'leaflet');
  const [providerNotice, setProviderNotice] = useState(
    GOOGLE_KEY ? 'Memuat Google Maps…' : 'Google Maps belum dikonfigurasi; peta terbuka aktif.'
  );
  const [mapType, setMapType] = useState('roadmap');
  const [routeMode, setRouteMode] = useState('WALKING');
  const [routeGeometry, setRouteGeometry] = useState(null);
  const [routeStatus, setRouteStatus] = useState('');
  const googleContainerRef = useRef(null);
  const googleMapRef = useRef(null);
  const directionsServiceRef = useRef(null);
  const directionsRendererRef = useRef(null);
  const googleMarkersRef = useRef([]);
  const googleBoundaryRef = useRef(null);
  const googleUserMarkerRef = useRef(null);
  const osrmPolylineRef = useRef(null);
  const routeRequestRef = useRef(0);

  useEffect(() => {
    if (!GOOGLE_KEY) {
      setProvider('leaflet');
      return undefined;
    }
    let active = true;
    loadGoogleMapsApi(GOOGLE_KEY)
      .then(() => {
        if (active) {
          setProvider('google');
          setProviderNotice('Google Maps aktif.');
        }
      })
      .catch(() => {
        if (active) {
          setProvider('leaflet');
          setProviderNotice('Google Maps gagal dimuat; beralih ke peta terbuka.');
        }
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (provider !== 'google' || !googleContainerRef.current || !window.google?.maps) return undefined;
    const google = window.google.maps;
    const map = new google.Map(googleContainerRef.current, {
      center: focus,
      zoom: 17,
      mapTypeId: mapType,
      mapTypeControl: false,
      streetViewControl: false,
      fullscreenControl: true
    });
    googleMapRef.current = map;
    directionsServiceRef.current = new google.DirectionsService();
    directionsRendererRef.current = new google.DirectionsRenderer({
      map,
      preserveViewport: false,
      suppressMarkers: false
    });
    return () => {
      directionsRendererRef.current?.setMap(null);
      osrmPolylineRef.current?.setMap(null);
      googleMarkersRef.current.forEach((marker) => marker.setMap(null));
      googleBoundaryRef.current?.setMap(null);
      googleUserMarkerRef.current?.setMap(null);
      directionsServiceRef.current = null;
      directionsRendererRef.current = null;
      googleMarkersRef.current = [];
      googleBoundaryRef.current = null;
      googleUserMarkerRef.current = null;
      googleMapRef.current = null;
    };
  }, [provider]);

  useEffect(() => {
    if (provider === 'google' && googleMapRef.current) {
      googleMapRef.current.setCenter(focus);
      googleMapRef.current.setZoom(17);
    }
  }, [focus, provider]);

  useEffect(() => {
    if (provider === 'google' && location && googleMapRef.current) {
      googleMapRef.current.panTo({ lat: location.latitude, lng: location.longitude });
    }
  }, [location, provider]);

  useEffect(() => {
    if (provider !== 'google' || !googleMapRef.current || !window.google?.maps) return undefined;
    const google = window.google.maps;
    googleMarkersRef.current.forEach((marker) => marker.setMap(null));
    googleMarkersRef.current = [];
    googleBoundaryRef.current?.setMap(null);
    googleBoundaryRef.current = new google.Data({ map: googleMapRef.current });
    googleBoundaryRef.current.setStyle({
      strokeColor: '#1e3a8a',
      strokeWeight: 2,
      fillColor: '#0284c7',
      fillOpacity: 0.12
    });
    googleBoundaryRef.current.addListener('click', (event) => {
      const buildingId = Number(event.feature.getProperty('buildingId'));
      const building = buildings.find((item) => Number(item.id) === buildingId);
      if (building) onSelectBuilding?.(building);
    });

    buildings.forEach((building) => {
      const marker = new google.Marker({
        map: googleMapRef.current,
        position: { lat: Number(building.latitude), lng: Number(building.longitude) },
        title: `${building.nama_gedung} · ${building.kode_gedung}`
      });
      marker.addListener('click', () => onSelectBuilding?.(building));
      googleMarkersRef.current.push(marker);
      if (building.boundary) {
        const feature = {
          type: 'Feature',
          properties: {
            ...(building.boundary.type === 'Feature' ? building.boundary.properties : {}),
            buildingId: Number(building.id)
          },
          geometry: building.boundary.type === 'Feature'
            ? building.boundary.geometry
            : building.boundary
        };
        googleBoundaryRef.current.addGeoJson(feature);
      }
    });

    rooms.forEach((room) => {
      const marker = new google.Marker({
        map: googleMapRef.current,
        position: { lat: Number(room.latitude), lng: Number(room.longitude) },
        title: `${room.nama_ruangan} · ${room.kode_ruangan}`,
        icon: {
          path: google.SymbolPath.CIRCLE,
          scale: 7,
          fillColor: '#0284c7',
          fillOpacity: 1,
          strokeColor: '#ffffff',
          strokeWeight: 2
        }
      });
      marker.addListener('click', () => onSelectRoom(room));
      googleMarkersRef.current.push(marker);
    });

    return () => {
      googleMarkersRef.current.forEach((marker) => marker.setMap(null));
      googleMarkersRef.current = [];
      googleBoundaryRef.current?.setMap(null);
      googleBoundaryRef.current = null;
    };
  }, [buildings, onSelectBuilding, onSelectRoom, provider, rooms]);

  useEffect(() => {
    if (provider !== 'google' || !googleMapRef.current || !window.google?.maps) return undefined;
    googleUserMarkerRef.current?.setMap(null);
    if (location) {
      googleUserMarkerRef.current = new window.google.maps.Marker({
        map: googleMapRef.current,
        position: { lat: location.latitude, lng: location.longitude },
        title: isSimulatedLocation ? 'Titik awal simulasi UBB' : 'Lokasi Anda',
        icon: {
          path: window.google.maps.SymbolPath.CIRCLE,
          scale: 9,
          fillColor: isSimulatedLocation ? '#f97316' : '#2563eb',
          fillOpacity: 1,
          strokeColor: '#ffffff',
          strokeWeight: 3
        }
      });
    }
    return () => googleUserMarkerRef.current?.setMap(null);
  }, [isSimulatedLocation, location, provider]);

  useEffect(() => {
    const requestId = ++routeRequestRef.current;
    setRouteGeometry(null);
    osrmPolylineRef.current?.setMap(null);
    osrmPolylineRef.current = null;
    if (!routeTarget || !location) {
      directionsRendererRef.current?.set('directions', null);
      setRouteStatus('');
      return undefined;
    }

    directionsRendererRef.current?.set('directions', null);
    setRouteStatus('Menghitung jalur jalan nyata…');
    const origin = { lat: Number(location.latitude), lng: Number(location.longitude) };
    const destination = {
      lat: Number(routeTarget.latitude),
      lng: Number(routeTarget.longitude)
    };

    async function routeWithOsrm(note = '') {
      const routeCoordinates = `${origin.lng},${origin.lat};${destination.lng},${destination.lat}`;
      const response = await fetch(
        `https://router.project-osrm.org/route/v1/driving/${routeCoordinates}?overview=full&geometries=geojson&steps=false`
      );
      if (!response.ok) throw new Error(`OSRM mengembalikan HTTP ${response.status}.`);
      const data = await response.json();
      if (data.code !== 'Ok' || !data.routes?.length) {
        throw new Error(data.message || 'OSRM tidak menemukan jalur jalan untuk titik ini.');
      }
      if (requestId !== routeRequestRef.current) return;
      const geometryCoordinates = data.routes[0].geometry.coordinates;
      if (provider === 'google' && googleMapRef.current && window.google?.maps) {
        osrmPolylineRef.current = new window.google.maps.Polyline({
          path: geometryCoordinates.map(([lng, lat]) => ({ lat, lng })),
          strokeColor: '#f97316',
          strokeWeight: 5,
          strokeOpacity: 0.92
        });
        osrmPolylineRef.current.setMap(googleMapRef.current);
        const bounds = new window.google.maps.LatLngBounds();
        geometryCoordinates.forEach(([lng, lat]) => bounds.extend({ lat, lng }));
        googleMapRef.current.fitBounds(bounds, 40);
      } else {
        setRouteGeometry(geometryCoordinates.map(([lng, lat]) => [lat, lng]));
      }
      const distance = formatDistance(data.routes[0].distance);
      const duration = Math.max(1, Math.round(data.routes[0].duration / 60));
      const modeNote = routeMode === 'WALKING'
        ? 'OSRM publik memakai profil kendaraan; aktifkan Google Maps untuk jalur pejalan kaki.'
        : '';
      setRouteStatus(`${note}Rute OSRM · ${distance} · sekitar ${duration} menit.${modeNote ? ` ${modeNote}` : ''}`);
    }

    async function calculateRoute() {
      if (provider === 'google' && directionsServiceRef.current) {
        try {
          const result = await directionsServiceRef.current.route({
            origin,
            destination,
            travelMode: window.google.maps.TravelMode[routeMode]
          });
          if (requestId !== routeRequestRef.current) return;
          directionsRendererRef.current?.setDirections(result);
          const leg = result.routes[0].legs[0];
          setRouteStatus(`${routeMode === 'WALKING' ? 'Jalan kaki' : 'Berkendara'} · ${leg.distance.text} · sekitar ${leg.duration.text}.`);
          return;
        } catch {
          if (requestId === routeRequestRef.current) {
            await routeWithOsrm('Google Directions gagal; ');
          }
          return;
        }
      }
      await routeWithOsrm();
    }

    calculateRoute().catch((error) => {
      if (requestId === routeRequestRef.current) {
        setRouteStatus(`Rute tidak tersedia: ${error.message}`);
      }
    });
    return () => { routeRequestRef.current += 1; };
  }, [location, provider, routeMode, routeTarget]);

  function changeMapType(value) {
    setMapType(value);
    googleMapRef.current?.setMapTypeId(value);
  }

  const destination = routeTarget
    ? [Number(routeTarget.latitude), Number(routeTarget.longitude)]
    : null;

  return (
    <>
      {provider === 'google' ? (
        <div ref={googleContainerRef} className="campus-map google-map-canvas" aria-label="Peta Google Maps" />
      ) : (
        <MapContainer center={[focus.lat, focus.lng]} zoom={17} scrollWheelZoom className="campus-map">
          {mapType === 'roadmap' ? (
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
              url={OSM_TILES}
              maxZoom={20}
            />
          ) : (
            <>
              <TileLayer
                attribution='Tiles &copy; Esri — Source: Esri, Maxar, Earthstar Geographics'
                url={ESRI_IMAGERY_TILES}
                maxZoom={19}
              />
              {mapType === 'hybrid' && (
                <TileLayer
                  attribution='Labels &copy; Esri'
                  url={ESRI_LABEL_TILES}
                  maxZoom={19}
                />
              )}
            </>
          )}
          <MapClick onPick={onPick} />
          <Recenter location={location} focus={focus} />
          {buildings.map((building) => (
            <Fragment key={`building-${building.id}`}>
              {building.boundary && (
                <GeoJSON
                  key={`boundary-${building.id}-${JSON.stringify(building.boundary)}`}
                  data={building.boundary}
                  style={{ color: '#1e3a8a', weight: 2, fillColor: '#0284c7', fillOpacity: 0.12 }}
                  eventHandlers={{ click: () => onSelectBuilding?.(building) }}
                />
              )}
              <Marker
                position={[Number(building.latitude), Number(building.longitude)]}
                icon={buildingIcon}
                eventHandlers={{ click: () => onSelectBuilding?.(building) }}
              >
                <Tooltip direction="top">{building.nama_gedung}</Tooltip>
                <Popup>
                  <div className="map-popup">
                    <strong>{building.nama_gedung}</strong>
                    <small>{building.kode_gedung}</small>
                    {building.deskripsi && <p>{building.deskripsi}</p>}
                    <button className="text-button" onClick={() => onSelectBuilding?.(building)}>
                      Lihat detail gedung
                    </button>
                    {allRooms.find((room) => Number(room.building_id) === Number(building.id)) && (
                      <button
                        className="primary-button"
                        onClick={() => {
                          const room = allRooms.find((item) => Number(item.building_id) === Number(building.id));
                          if (room) onSelectRoom(room);
                        }}
                      >
                        Lihat ruangan
                      </button>
                    )}
                  </div>
                </Popup>
              </Marker>
            </Fragment>
          ))}
          {rooms.map((room) => (
            <CircleMarker
              key={`room-${room.id}`}
              center={[Number(room.latitude), Number(room.longitude)]}
              radius={Number(selectedRoom?.id) === Number(room.id) ? 9 : 6}
              pathOptions={{
                color: '#ffffff',
                weight: 2,
                fillColor: Number(selectedRoom?.id) === Number(room.id) ? '#f97316' : '#0284c7',
                fillOpacity: 1
              }}
              eventHandlers={{ click: () => onSelectRoom(room) }}
            >
              <Tooltip direction="top">{room.nama_ruangan} · {room.kode_ruangan}</Tooltip>
              <Popup>
                <div className="map-popup">
                  <strong>{room.nama_ruangan}</strong>
                  <small>{room.kode_ruangan} · Lantai {room.lantai}</small>
                  <p>{room.nama_gedung}{room.nama_kategori ? ` · ${room.nama_kategori}` : ''}</p>
                  {room.deskripsi && <p>{room.deskripsi}</p>}
                  <button className="text-button" onClick={() => onSelectRoom(room)}>Lihat detail</button>
                  <button className="primary-button" onClick={() => onRouteRoom?.(room)}>Rute ke ruangan</button>
                </div>
              </Popup>
            </CircleMarker>
          ))}
          {location && (
            <CircleMarker
              center={[location.latitude, location.longitude]}
              radius={9}
              pathOptions={{
                color: '#ffffff',
                weight: 3,
                fillColor: isSimulatedLocation ? '#f97316' : '#2563eb',
                fillOpacity: 1
              }}
            >
              <Tooltip direction="top">{isSimulatedLocation ? 'Titik awal simulasi UBB' : 'Lokasi Anda'}</Tooltip>
            </CircleMarker>
          )}
          {provider === 'leaflet' && routeGeometry && (
            <Polyline
              positions={routeGeometry}
              pathOptions={{ color: '#f97316', weight: 5, opacity: 0.92 }}
            />
          )}
        </MapContainer>
      )}
      <div className="map-layer-switcher">
        <label>
          <span>Peta</span>
          <select aria-label="Jenis peta" value={mapType} onChange={(event) => changeMapType(event.target.value)}>
            <option value="roadmap">Peta Jalan</option>
            <option value="satellite">Satelit</option>
            <option value="hybrid">Hybrid</option>
          </select>
        </label>
      </div>
      {routeTarget && (
        <section className="route-controls" aria-label="Informasi dan kontrol rute">
          <label>
            <span>MODE RUTE</span>
            <select value={routeMode} onChange={(event) => setRouteMode(event.target.value)}>
              <option value="WALKING">Jalan kaki</option>
              <option value="DRIVING">Berkendara</option>
            </select>
          </label>
          <p role="status">{routeStatus}</p>
          <button type="button" className="secondary-button" onClick={onClearRoute}>Hapus rute</button>
        </section>
      )}
      <div className="map-provider-status" role="status">{providerNotice}</div>
    </>
  );
}
