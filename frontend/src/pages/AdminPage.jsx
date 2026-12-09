import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import CoordinatePicker from '../components/CoordinatePicker';
import { api } from '../api';

const RESOURCES = {
  buildings: {
    title: 'Gedung',
    roles: ['super_admin', 'admin_sarpras'],
    fields: [
      ['kode_gedung', 'Kode gedung', 'text', true],
      ['nama_gedung', 'Nama gedung', 'text', true],
      ['deskripsi', 'Deskripsi', 'textarea'],
      ['latitude', 'Latitude', 'number', true],
      ['longitude', 'Longitude', 'number', true]
    ],
    columns: ['kode_gedung', 'nama_gedung', 'latitude', 'longitude']
  },
  rooms: {
    title: 'Ruangan',
    roles: ['super_admin', 'admin_sarpras', 'operator'],
    fields: [
      ['building_id', 'Gedung', 'building', true],
      ['category_id', 'Kategori', 'category', true],
      ['nama_ruangan', 'Nama ruangan', 'text', true],
      ['kode_ruangan', 'Kode ruangan', 'text', true],
      ['lantai', 'Lantai', 'number'],
      ['latitude', 'Latitude', 'number', true],
      ['longitude', 'Longitude', 'number', true],
      ['foto_url', 'URL foto', 'url'],
      ['jam_operasional', 'Jam operasional', 'text'],
      ['deskripsi', 'Deskripsi', 'textarea']
    ],
    columns: ['kode_ruangan', 'nama_ruangan', 'building_id', 'lantai']
  },
  categories: {
    title: 'Kategori',
    roles: ['super_admin', 'admin_sarpras'],
    fields: [['nama_kategori', 'Nama kategori', 'text', true], ['deskripsi', 'Deskripsi', 'textarea']],
    columns: ['nama_kategori', 'deskripsi']
  },
  schedules: {
    title: 'Jadwal kuliah',
    roles: ['super_admin', 'admin_sarpras', 'operator'],
    fields: [
      ['room_id', 'Ruangan', 'room', true],
      ['kode_mk', 'Kode mata kuliah', 'text', true],
      ['nama_mk', 'Nama mata kuliah', 'text', true],
      ['hari', 'Hari', 'day', true],
      ['jam_mulai', 'Jam mulai', 'time', true],
      ['jam_selesai', 'Jam selesai', 'time', true]
    ],
    columns: ['kode_mk', 'nama_mk', 'room_id', 'hari', 'jam_mulai']
  }
};

const EMPTY = { buildings: [], rooms: [], categories: [], schedules: [] };
const DEFAULT_CENTER = { latitude: '-2.0709276', longitude: '106.0787598' };

function LoginPage() {
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const result = await api('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ username, password })
      });
      localStorage.setItem('campusnav-token', result.token);
      localStorage.setItem('campusnav-user', JSON.stringify(result.user));
      navigate('/admin', { replace: true });
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="login-shell">
      <div className="login-art">
        <div className="login-logo">C<span>•</span></div>
        <span className="eyebrow">CAMPUSNAV · ADMINISTRATION</span>
        <h1>Kelola ruang,<br /><em>hubungkan kampus.</em></h1>
        <p>Kelola informasi gedung, fasilitas, dan jadwal perkuliahan dari satu tempat.</p>
        <div className="login-art-bottom">SISTEM DIREKTORI GEOSPASIAL KAMPUS</div>
      </div>
      <section className="login-form-wrap">
        <Link className="back-link" to="/">← Kembali ke peta publik</Link>
        <form className="login-card" onSubmit={submit}>
          <span className="eyebrow">PORTAL ADMIN</span>
          <h2>Selamat datang</h2>
          <p>Masuk dengan akun operator atau administrator.</p>
          <label className="form-field"><span>Username</span><input value={username} onChange={(event) => setUsername(event.target.value)} autoComplete="username" required /></label>
          <label className="form-field"><span>Password</span><input type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" required /></label>
          {error && <p className="form-error" role="alert">{error}</p>}
          <button className="primary-button login-submit" disabled={submitting}>{submitting ? 'Memverifikasi…' : 'Masuk ke dashboard'} <span>→</span></button>
          <small className="login-note">Akses diberikan sesuai peran akun yang terdaftar.</small>
        </form>
      </section>
    </main>
  );
}

function AdminDashboard() {
  const navigate = useNavigate();
  const [user, setUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem('campusnav-user') || 'null'); } catch { return null; }
  });
  const [resource, setResource] = useState('rooms');
  const [rows, setRows] = useState([]);
  const [lookups, setLookups] = useState(EMPTY);
  const [form, setForm] = useState({});
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  const allowedResources = useMemo(
    () => Object.entries(RESOURCES).filter(([, config]) => config.roles.includes(user?.role)),
    [user]
  );
  const config = RESOURCES[resource];

  useEffect(() => {
    let active = true;
    api('/auth/me')
      .then(({ user: current }) => {
        if (active) {
          setUser(current);
          localStorage.setItem('campusnav-user', JSON.stringify(current));
        }
      })
      .catch(() => {
        localStorage.removeItem('campusnav-token');
        localStorage.removeItem('campusnav-user');
        navigate('/admin/login', { replace: true });
      });
    return () => { active = false; };
  }, [navigate]);

  useEffect(() => {
    if (user && !RESOURCES[resource].roles.includes(user.role)) setResource(allowedResources[0]?.[0] || 'rooms');
  }, [user, resource, allowedResources]);

  useEffect(() => {
    Promise.all([api('/map'), api('/categories')])
      .then(([mapData, categories]) => {
        setLookups({ ...EMPTY, buildings: mapData.buildings, rooms: mapData.rooms, categories });
      })
      .catch((requestError) => setError(requestError.message));
  }, []);

  async function loadRows(selected = resource) {
    try {
      const data = await api(`/admin/${selected}`);
      setRows(data);
      setError('');
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  useEffect(() => {
    if (user && RESOURCES[resource].roles.includes(user.role)) loadRows(resource);
  }, [user, resource]);

  function resetForm() {
    setEditing(null);
    const initial = {};
    for (const [field] of config.fields) initial[field] = field === 'lantai' ? 1 : '';
    setForm(initial);
  }

  function editRow(row) {
    setEditing(row.id);
    const values = {};
    for (const [field] of config.fields) {
      const value = row[field];
      values[field] = value == null ? '' : field.startsWith('jam_') ? String(value).slice(0, 5) : value;
    }
    setForm(values);
    setError('');
    setNotice('');
  }

  async function save(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await api(`/admin/${resource}${editing ? `/${editing}` : ''}`, {
        method: editing ? 'PUT' : 'POST',
        body: JSON.stringify(form)
      });
      setNotice(editing ? 'Perubahan berhasil disimpan.' : 'Data baru berhasil ditambahkan.');
      resetForm();
      await loadRows();
      if (resource === 'buildings' || resource === 'rooms' || resource === 'categories') {
        const [mapData, categories] = await Promise.all([api('/map'), api('/categories')]);
        setLookups({ ...EMPTY, buildings: mapData.buildings, rooms: mapData.rooms, categories });
      }
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  async function removeRow(row) {
    if (!window.confirm(`Hapus data "${row.nama_ruangan || row.nama_gedung || row.nama_kategori || row.nama_mk || row.kode_gedung || row.kode_ruangan}"?`)) return;
    setError('');
    setNotice('');
    try {
      await api(`/admin/${resource}/${row.id}`, { method: 'DELETE' });
      setNotice('Data berhasil dihapus.');
      if (editing === row.id) resetForm();
      await loadRows();
      if (resource === 'buildings' || resource === 'rooms' || resource === 'categories') {
        const [mapData, categories] = await Promise.all([api('/map'), api('/categories')]);
        setLookups({ ...EMPTY, buildings: mapData.buildings, rooms: mapData.rooms, categories });
      }
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  function logout() {
    localStorage.removeItem('campusnav-token');
    localStorage.removeItem('campusnav-user');
    navigate('/admin/login', { replace: true });
  }

  function formatCell(row, field) {
    if (field === 'building_id') return lookups.buildings.find((item) => item.id === row[field])?.nama_gedung || `#${row[field]}`;
    if (field === 'category_id') return lookups.categories.find((item) => item.id === row[field])?.nama_kategori || `#${row[field]}`;
    if (field === 'room_id') {
      const room = lookups.rooms.find((item) => item.id === row[field]);
      return room ? `${room.kode_ruangan} · ${room.nama_ruangan}` : `#${row[field]}`;
    }
    if (field === 'latitude' || field === 'longitude') return Number(row[field]).toFixed(5);
    return row[field] ?? '—';
  }

  if (!user) return <div className="admin-loading">Memverifikasi sesi admin…</div>;

  return (
    <main className="admin-shell">
      <aside className="admin-sidebar">
        <Link to="/" className="admin-brand"><span className="brand-mark">C<span>•</span></span><b>CampusNav</b></Link>
        <div className="admin-side-label">WORKSPACE</div>
        <nav className="admin-nav" aria-label="Modul administrasi">
          {allowedResources.map(([key, item]) => (
            <button className={key === resource ? 'active' : ''} key={key} onClick={() => { setResource(key); setNotice(''); setError(''); resetForm(); }}>
              <span className="nav-glyph">{({ buildings: '⌂', rooms: '▦', categories: '◈', schedules: '◷' })[key]}</span>{item.title}
            </button>
          ))}
        </nav>
        <div className="admin-sidebar-bottom">
          <div className="profile-chip"><span>{user.nama_lengkap?.slice(0, 1) || 'A'}</span><div><b>{user.nama_lengkap}</b><small>{user.role.replace('_', ' ')}</small></div></div>
          <button className="logout-button" onClick={logout}>↗ <span>Keluar</span></button>
        </div>
      </aside>

      <section className="admin-content">
        <header className="admin-topbar">
          <div><span className="breadcrumb">CampusNav <i>/</i> Admin <i>/</i> {config.title}</span><h1>Manajemen {config.title.toLowerCase()}</h1></div>
          <Link to="/" className="view-map-link">Lihat peta publik ↗</Link>
        </header>
        <div className="admin-workspace">
          <section className="crud-list-card">
            <div className="crud-card-head"><div><span className="eyebrow">DATA TERDAFTAR</span><h2>{config.title} <span>{rows.length}</span></h2></div><button className="refresh-button" onClick={() => loadRows()}>↻ <span>Segarkan</span></button></div>
            <div className="table-scroll">
              <table>
                <thead><tr>{config.columns.map((field) => <th key={field}>{config.fields.find((item) => item[0] === field)?.[1] || field}</th>)}<th className="actions-head">AKSI</th></tr></thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.id}>
                      {config.columns.map((field) => <td key={field}>{formatCell(row, field)}</td>)}
                      <td><div className="row-actions"><button onClick={() => editRow(row)}>Ubah</button><button className="delete-action" onClick={() => removeRow(row)}>Hapus</button></div></td>
                    </tr>
                  ))}
                  {!rows.length && <tr><td className="empty-table" colSpan={config.columns.length + 1}>Belum ada data {config.title.toLowerCase()}.</td></tr>}
                </tbody>
              </table>
            </div>
            <div className="table-foot">Menampilkan {rows.length} data</div>
          </section>

          <section className="crud-form-card">
            <div className="crud-card-head"><div><span className="eyebrow">{editing ? 'PERBARUI DATA' : 'INPUT BARU'}</span><h2>{editing ? `Ubah ${config.title.toLowerCase()}` : `Tambah ${config.title.toLowerCase()}`}</h2></div>{editing && <button className="cancel-edit" onClick={resetForm}>Batal</button>}</div>
            <form onSubmit={save} className="crud-form">
              {config.fields.map(([field, label, type, required]) => (
                <label key={field} className={`form-field ${type === 'textarea' ? 'field-full' : ''}`}>
                  <span>{label}{required && <i> *</i>}</span>
                  {type === 'textarea' ? (
                    <textarea rows="3" value={form[field] ?? ''} required={required} onChange={(event) => setForm({ ...form, [field]: event.target.value })} />
                  ) : type === 'building' || type === 'category' || type === 'room' ? (
                    <select value={form[field] ?? ''} required={required} onChange={(event) => setForm({ ...form, [field]: event.target.value })}>
                      <option value="">Pilih {label.toLowerCase()}</option>
                      {(type === 'building' ? lookups.buildings : type === 'category' ? lookups.categories : lookups.rooms).map((option) => (
                        <option value={option.id} key={option.id}>
                          {type === 'building' ? option.nama_gedung : type === 'category' ? option.nama_kategori : `${option.kode_ruangan} · ${option.nama_ruangan}`}
                        </option>
                      ))}
                    </select>
                  ) : type === 'day' ? (
                    <select value={form[field] ?? ''} required={required} onChange={(event) => setForm({ ...form, [field]: event.target.value })}>
                      <option value="">Pilih hari</option>
                      {['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'].map((day) => <option value={day} key={day}>{day}</option>)}
                    </select>
                  ) : (
                    <input
                      type={type}
                      min={type === 'number' && ['latitude', 'longitude'].includes(field) ? undefined : type === 'number' ? '1' : undefined}
                      max={field === 'latitude' ? '90' : field === 'longitude' ? '180' : undefined}
                      step={type === 'number' && ['latitude', 'longitude'].includes(field) ? 'any' : undefined}
                      value={form[field] ?? ''}
                      required={required}
                      onChange={(event) => setForm({ ...form, [field]: event.target.value })}
                    />
                  )}
                </label>
              ))}
              {config.fields.some(([field]) => field === 'latitude') && (
                <CoordinatePicker
                  latitude={form.latitude || DEFAULT_CENTER.latitude}
                  longitude={form.longitude || DEFAULT_CENTER.longitude}
                  onChange={(coords) => setForm({ ...form, ...coords })}
                />
              )}
              {error && <p className="form-error field-full" role="alert">{error}</p>}
              {notice && <p className="form-success field-full" role="status">{notice}</p>}
              <div className="form-actions field-full">
                <button className="primary-button" disabled={busy}>{busy ? 'Menyimpan…' : editing ? 'Simpan perubahan' : `Tambah ${config.title.toLowerCase()}`} <span>→</span></button>
                {!editing && <button className="secondary-button" type="button" onClick={resetForm}>Kosongkan</button>}
              </div>
            </form>
          </section>
        </div>
      </section>
    </main>
  );
}

export default function AdminPage() {
  const token = localStorage.getItem('campusnav-token');
  return window.location.pathname === '/admin/login' || !token ? <LoginPage /> : <AdminDashboard />;
}
