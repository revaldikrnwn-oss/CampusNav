import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, Route, Routes } from 'react-router-dom';
import CampusMap from './components/CampusMap';
import RoomDetails from './components/RoomDetails';
import AdminPage from './pages/AdminPage';
import { api, formatDistance } from './api';

const CAMPUS_CENTER = { latitude: -2.0709276, longitude: 106.0787598 };
const CAMPUS_B_CENTER = { latitude: -2.1456, longitude: 106.1498 };
const CAMPUS_ORIGIN_LIMIT_METERS = 2000;

function distanceMeters(first, second) {
  const radians = (degrees) => degrees * Math.PI / 180;
  const latitudeDelta = radians(second.latitude - first.latitude);
  const longitudeDelta = radians(second.longitude - first.longitude);
  const latitudeOne = radians(first.latitude);
  const latitudeTwo = radians(second.latitude);
  const a = Math.sin(latitudeDelta / 2) ** 2
    + Math.cos(latitudeOne) * Math.cos(latitudeTwo) * Math.sin(longitudeDelta / 2) ** 2;
  return 6371000 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function PublicMap() {
  const [mapData, setMapData] = useState({ buildings: [], rooms: [] });
  const [categories, setCategories] = useState([]);
  const [activeRoom, setActiveRoom] = useState(null);
  const [activeBuilding, setActiveBuilding] = useState(null);
  const [category, setCategory] = useState('');
  const [floor, setFloor] = useState('');
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [location, setLocation] = useState(null);
  const [isSimulatedLocation, setIsSimulatedLocation] = useState(false);
  const [nearest, setNearest] = useState(null);
  const [locationMessage, setLocationMessage] = useState('');
  const [outsideCampus, setOutsideCampus] = useState(false);
  const [routeRequested, setRouteRequested] = useState(false);
  const [campusFocus, setCampusFocus] = useState('main');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([api('/map'), api('/categories')])
      .then(([data, categoryData]) => {
        setMapData(data);
        setCategories(categoryData);
        setError('');
      })
      .catch((requestError) => setError(requestError.message))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const term = query.trim();
    if (term.length < 2) {
      setResults([]);
      return undefined;
    }
    let active = true;
    const timer = window.setTimeout(() => {
      api(`/search?q=${encodeURIComponent(term)}`)
        .then((data) => { if (active) setResults(data); })
        .catch((requestError) => { if (active) setError(requestError.message); });
    }, 250);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [query]);

  const floors = useMemo(
    () => [...new Set(mapData.rooms.map((room) => room.lantai))].sort((a, b) => a - b),
    [mapData.rooms]
  );
  const availableCategories = useMemo(() => {
    const categoryIds = new Set(mapData.rooms.map((room) => Number(room.category_id)));
    return categories.filter((item) => categoryIds.has(Number(item.id)));
  }, [categories, mapData.rooms]);
  const filteredRooms = useMemo(
    () => mapData.rooms.filter((room) =>
      (!category || String(room.category_id) === category) &&
      (!floor || String(room.lantai) === floor)
    ),
    [mapData.rooms, category, floor]
  );

  const chooseRoom = useCallback((room) => {
    setActiveBuilding(null);
    setActiveRoom(room);
    setRouteRequested(false);
    const building = mapData.buildings.find((item) => Number(item.id) === Number(room.building_id));
    setCampusFocus(building?.kode_gedung === 'KAMPUS-B' ? 'kampus-b' : 'main');
    setQuery('');
    setResults([]);
  }, [mapData.buildings]);
  const chooseBuilding = useCallback((building) => {
    setActiveRoom(null);
    setActiveBuilding(building);
    setRouteRequested(false);
  }, []);

  function navigateToRoom(room) {
    chooseRoom(room);
    if (!location) {
      locateUser(room);
    } else if (outsideCampus) {
      setLocationMessage('Titik awal Anda berada lebih dari 2 km dari UBB. Simulasikan titik awal kampus untuk memulai rute.');
    } else {
      setRouteRequested(true);
    }
  }

  function locateUser(targetRoom = null) {
    setLocationMessage('');
    setNearest(null);
    setOutsideCampus(false);
    setRouteRequested(false);
    if (!navigator.geolocation) {
      setLocationMessage('Browser ini tidak mendukung geolokasi.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        const point = { latitude: coords.latitude, longitude: coords.longitude };
        setLocation(point);
        setIsSimulatedLocation(false);
        const distanceToCampus = distanceMeters(point, CAMPUS_CENTER);
        if (distanceToCampus > CAMPUS_ORIGIN_LIMIT_METERS) {
          setOutsideCampus(true);
          setLocationMessage(`Lokasi Anda ${formatDistance(distanceToCampus)} dari pusat UBB (lebih dari 2 km). Gunakan simulasi agar navigasi dalam kampus mudah diuji.`);
          return;
        }

        setLocationMessage(`Lokasi Anda ${formatDistance(distanceToCampus)} dari pusat UBB.`);
        if (targetRoom) {
          setRouteRequested(true);
          return;
        }

        setLocationMessage((message) => `${message} Menghitung ruangan terdekat…`);
        try {
          const result = await api(`/navigation/nearest?lat=${point.latitude}&lng=${point.longitude}`);
          setNearest(result);
          chooseRoom(result);
          setRouteRequested(true);
          setLocationMessage(`Tujuan terdekat berjarak ${formatDistance(result.distance_meters)} dari lokasi Anda.`);
        } catch (requestError) {
          setLocationMessage(requestError.message);
        }
      },
      (geoError) => {
        const message = {
          1: 'Izin lokasi ditolak. Aktifkan izin lokasi untuk menggunakan fitur ini.',
          2: 'Lokasi tidak dapat ditentukan. Coba lagi di area terbuka.',
          3: 'Permintaan lokasi melewati batas waktu.'
        }[geoError.code] || 'Lokasi tidak dapat diakses.';
        setLocationMessage(message);
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 30000 }
    );
  }

  async function simulateCampusLocation() {
    const point = { ...CAMPUS_CENTER };
    setLocation(point);
    setIsSimulatedLocation(true);
    setOutsideCampus(false);
    setNearest(null);
    setCampusFocus('main');
    setLocationMessage('Titik awal disimulasikan di pusat Universitas Bangka Belitung.');
    if (activeRoom) {
      setRouteRequested(true);
      return;
    }
    try {
      const result = await api(`/navigation/nearest?lat=${point.latitude}&lng=${point.longitude}`);
      setNearest(result);
      chooseRoom(result);
      setRouteRequested(true);
      setLocationMessage(`Titik awal simulasi UBB · tujuan terdekat ${formatDistance(result.distance_meters)}.`);
    } catch (requestError) {
      setLocationMessage(requestError.message);
    }
  }

  const focus = campusFocus === 'kampus-b'
    ? { lat: CAMPUS_B_CENTER.latitude, lng: CAMPUS_B_CENTER.longitude }
    : { lat: CAMPUS_CENTER.latitude, lng: CAMPUS_CENTER.longitude };

  return (
    <main className="public-shell">
      <aside className="explorer-panel">
        <header className="brand-row">
          <div className="brand-mark">C<span>•</span></div>
          <div>
            <strong>CampusNav</strong>
            <small>UNIVERSITAS BANGKA BELITUNG</small>
          </div>
          <Link className="admin-link" to="/admin/login" aria-label="Masuk admin">↗</Link>
        </header>

        <section className="welcome-block">
          <span className="eyebrow">JELAJAHI KAMPUS</span>
          <h1>Temukan ruang.<br /><em>Temukan arah.</em></h1>
          <p>Direktori kampus interaktif untuk membantu aktivitas akademikmu.</p>
        </section>

        <div className="search-wrap">
          <span className="search-icon" aria-hidden="true">⌕</span>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Cari ruang, gedung, atau mata kuliah…"
            aria-label="Cari ruangan, gedung, atau mata kuliah"
          />
          {query && <button className="clear-search" onClick={() => setQuery('')} aria-label="Hapus pencarian">×</button>}
          {results.length > 0 && (
            <div className="search-results">
              {results.map((room) => (
                <button key={room.id} onClick={() => chooseRoom(room)}>
                  <span className="result-symbol">⌖</span>
                  <span><b>{room.nama_ruangan}</b><small>{room.kode_ruangan} · {room.nama_gedung} · Lt. {room.lantai}</small></span>
                  <span className="result-arrow">↗</span>
                </button>
              ))}
            </div>
          )}
          {query.trim().length >= 2 && results.length === 0 && !error && (
            <div className="search-results empty-results">Tidak ada hasil yang cocok.</div>
          )}
        </div>

        <div className="filter-heading">
          <span>JELAJAHI DIREKTORI</span>
          <span>{filteredRooms.length} RUANG</span>
        </div>
        <div className="filter-row">
          <label>
            <span>KATEGORI</span>
            <select value={category} onChange={(event) => setCategory(event.target.value)}>
              <option value="">Semua fasilitas</option>
              {availableCategories.map((item) => <option value={item.id} key={item.id}>{item.nama_kategori}</option>)}
            </select>
          </label>
          <label>
            <span>LANTAI</span>
            <select value={floor} onChange={(event) => setFloor(event.target.value)}>
              <option value="">Semua</option>
              {floors.map((item) => <option value={item} key={item}>Lantai {item}</option>)}
            </select>
          </label>
        </div>

        <button className="location-button" onClick={() => locateUser()}>
          <span className="location-dot">◎</span>
          <span><b>Lokasi saya</b><small>Temukan tujuan terdekat</small></span>
          <span className="button-chevron">→</span>
        </button>
        {locationMessage && (
          <p className={`location-note ${outsideCampus ? '' : location ? 'success-note' : ''}`} role="status">
            {locationMessage}
          </p>
        )}
        {outsideCampus && (
          <button className="text-button simulate-location-button" onClick={simulateCampusLocation}>
            Simulasikan di Gerbang / Pusat UBB
          </button>
        )}

        <section className="directory-list">
          <div className="section-title">
            <span>RUANGAN DI PETA</span><span className="tiny-count">{filteredRooms.length}</span>
          </div>
          {loading && <p className="muted list-message">Memuat direktori…</p>}
          {!loading && !filteredRooms.length && <p className="muted list-message">Belum ada data ruangan pada filter ini.</p>}
          {filteredRooms.slice(0, 30).map((room) => (
            <button className="directory-item" key={room.id} onClick={() => chooseRoom(room)}>
              <span className="room-marker">⌖</span>
              <span className="directory-copy">
                <b>{room.nama_ruangan}</b>
                <small>{room.kode_ruangan} <i>·</i> {room.nama_gedung}</small>
              </span>
              <span className="floor-tag">L{room.lantai}</span>
            </button>
          ))}
          {filteredRooms.length > 30 && <p className="muted list-message">Peta menampilkan {filteredRooms.length} titik; daftar dibatasi 30.</p>}
        </section>
        <footer className="panel-footer">
          <span>Direktori &amp; Navigasi Kampus Terpadu Universitas Bangka Belitung (-2.0709276, 106.0787598)</span>
          <span className="online-indicator">PETA AKTIF</span>
        </footer>
      </aside>

      <section className="map-stage" aria-label="Peta interaktif kampus">
        <div className="map-topbar">
          <div className="map-context"><span className="context-pin">⌖</span><span><b>{campusFocus === 'kampus-b' ? 'Kampus B Pangkalpinang' : 'Kampus Terpadu UBB'}</b><small>Bangka Belitung, Indonesia</small></span></div>
          <div className="map-legend"><span><i className="legend-building" /> Gedung</span><span><i className="legend-room" /> Ruangan</span></div>
          <label className="campus-focus-control">
            <span className="sr-only">Fokus kampus</span>
            <select aria-label="Fokus kampus" value={campusFocus} onChange={(event) => setCampusFocus(event.target.value)}>
              <option value="main">Kampus Terpadu</option>
              <option value="kampus-b">Kampus B Pangkalpinang</option>
            </select>
          </label>
          <button className="map-locate" onClick={() => locateUser()}>◎ <span>Lokasi saya</span></button>
        </div>
        {error && <div className="map-alert" role="alert">{error}</div>}
        <CampusMap
          buildings={mapData.buildings}
          rooms={filteredRooms}
          allRooms={mapData.rooms}
          location={location}
          isSimulatedLocation={isSimulatedLocation}
          focus={focus}
          selectedRoom={activeRoom}
          onSelectRoom={chooseRoom}
          onRouteRoom={navigateToRoom}
          onClearRoute={() => setRouteRequested(false)}
          onSelectBuilding={chooseBuilding}
          routeTarget={routeRequested ? activeRoom : null}
        />
        {activeBuilding && (
          <section className="building-card">
            <button className="icon-button detail-close" onClick={() => setActiveBuilding(null)} aria-label="Tutup gedung">×</button>
            <span className="eyebrow">GEDUNG KAMPUS</span>
            <h2>{activeBuilding.nama_gedung}</h2>
            <p>{activeBuilding.kode_gedung}</p>
            {activeBuilding.deskripsi && <p>{activeBuilding.deskripsi}</p>}
            <button className="text-button" onClick={() => {
              const room = mapData.rooms.find((item) => Number(item.building_id) === Number(activeBuilding.id));
              if (room) chooseRoom(room);
            }}>Lihat ruangan gedung →</button>
          </section>
        )}
        {activeRoom && (
          <RoomDetails
            room={activeRoom}
            onClose={() => setActiveRoom(null)}
            onNavigate={navigateToRoom}
          />
        )}
      </section>
    </main>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<PublicMap />} />
      <Route path="/admin/*" element={<AdminPage />} />
    </Routes>
  );
}
