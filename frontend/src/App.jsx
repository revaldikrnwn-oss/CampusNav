import { useEffect, useMemo, useState } from 'react';
import { Link, Route, Routes } from 'react-router-dom';
import CampusMap from './components/CampusMap';
import RoomDetails from './components/RoomDetails';
import AdminPage from './pages/AdminPage';
import { api, formatDistance } from './api';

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
  const [nearest, setNearest] = useState(null);
  const [locationMessage, setLocationMessage] = useState('');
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
  const filteredRooms = useMemo(
    () => mapData.rooms.filter((room) =>
      (!category || String(room.category_id) === category) &&
      (!floor || String(room.lantai) === floor)
    ),
    [mapData.rooms, category, floor]
  );

  function chooseRoom(room) {
    setActiveBuilding(null);
    setActiveRoom(room);
    setQuery('');
    setResults([]);
  }

  function locateUser(targetRoom = null) {
    setLocationMessage('');
    setNearest(null);
    if (!navigator.geolocation) {
      setLocationMessage('Browser ini tidak mendukung geolokasi.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        const point = { latitude: coords.latitude, longitude: coords.longitude };
        setLocation(point);
        setLocationMessage('Menghitung ruangan terdekat…');
        try {
          const result = await api(`/navigation/nearest?lat=${point.latitude}&lng=${point.longitude}`);
          setNearest(result);
          setLocationMessage(`Tujuan terdekat berjarak ${formatDistance(result.distance_meters)}.`);
          if (!targetRoom) chooseRoom(result);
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
              {categories.map((item) => <option value={item.id} key={item.id}>{item.nama_kategori}</option>)}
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

        <button className="location-button" onClick={locateUser}>
          <span className="location-dot">◎</span>
          <span><b>Lokasi saya</b><small>Temukan tujuan terdekat</small></span>
          <span className="button-chevron">→</span>
        </button>
        {locationMessage && (
          <p className={nearest ? 'location-note success-note' : 'location-note'} role="status">
            {locationMessage}
          </p>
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
          <span>© CampusNav · Data demonstrasi</span>
          <span className="online-indicator">PETA AKTIF</span>
        </footer>
      </aside>

      <section className="map-stage" aria-label="Peta interaktif kampus">
        <div className="map-topbar">
          <div className="map-context"><span className="context-pin">⌖</span><span><b>Kampus Terpadu UBB</b><small>Bangka Belitung, Indonesia</small></span></div>
          <div className="map-legend"><span><i className="legend-building" /> Gedung</span><span><i className="legend-room" /> Ruangan</span></div>
          <button className="map-locate" onClick={locateUser}>◎ <span>Lokasi saya</span></button>
        </div>
        {error && <div className="map-alert" role="alert">{error}</div>}
        <CampusMap
          buildings={mapData.buildings}
          rooms={filteredRooms}
          location={location}
          selectedRoom={activeRoom}
          onSelectRoom={chooseRoom}
          onSelectBuilding={(building) => {
            setActiveRoom(null);
            setActiveBuilding(building);
          }}
          routeTarget={location && activeRoom ? activeRoom : null}
        />
        <div className="map-caption"><span className="caption-pulse" /> OpenStreetMap <i>·</i> Peta interaktif</div>
        {activeBuilding && (
          <section className="building-card">
            <button className="icon-button detail-close" onClick={() => setActiveBuilding(null)} aria-label="Tutup gedung">×</button>
            <span className="eyebrow">GEDUNG KAMPUS</span>
            <h2>{activeBuilding.nama_gedung}</h2>
            <p>{activeBuilding.kode_gedung}</p>
            {activeBuilding.deskripsi && <p>{activeBuilding.deskripsi}</p>}
            <button className="text-button" onClick={() => {
              const room = mapData.rooms.find((item) => item.building_id === activeBuilding.id);
              if (room) chooseRoom(room);
            }}>Lihat ruangan gedung →</button>
          </section>
        )}
        {activeRoom && (
          <RoomDetails
            room={activeRoom}
            onClose={() => setActiveRoom(null)}
            onNavigate={(room) => {
              if (!location) locateUser(room);
              setActiveRoom(room);
            }}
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
