(() => {
  'use strict';

  const page = document.body.dataset.page;
  const baseUrl = window.CAMPUSNAV.baseUrl;
  const apiUrl = window.CAMPUSNAV.apiUrl;
  const DEFAULT_CENTER = [-2.0785, 106.079];
  const DAYS = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  const RESOURCES = {
    buildings: {
      title: 'Gedung',
      roles: ['super_admin', 'admin_sarpras'],
      fields: [
        ['kode_gedung', 'Kode gedung', 'text', true],
        ['nama_gedung', 'Nama gedung', 'text', true],
        ['deskripsi', 'Deskripsi', 'textarea', false],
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
        ['lantai', 'Lantai', 'number', false],
        ['latitude', 'Latitude', 'number', true],
        ['longitude', 'Longitude', 'number', true],
        ['foto_url', 'URL foto', 'url', false],
        ['jam_operasional', 'Jam operasional', 'text', false],
        ['deskripsi', 'Deskripsi', 'textarea', false]
      ],
      columns: ['kode_ruangan', 'nama_ruangan', 'building_id', 'lantai']
    },
    categories: {
      title: 'Kategori',
      roles: ['super_admin', 'admin_sarpras'],
      fields: [
        ['nama_kategori', 'Nama kategori', 'text', true],
        ['deskripsi', 'Deskripsi', 'textarea', false]
      ],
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

  const state = {
    buildings: [],
    rooms: [],
    categories: [],
    schedules: [],
    selectedRoom: null,
    selectedBuilding: null,
    location: null,
    activeResource: 'rooms',
    editingId: null,
    user: null,
    rows: [],
    lookups: { buildings: [], rooms: [], categories: [] }
  };

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

  function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, (character) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    })[character]);
  }

  function safeImageUrl(value) {
    const url = String(value || '').trim();
    return /^(https?:\/\/|\/)/i.test(url) ? url : '';
  }

  function api(path, options = {}) {
    const [routePath, queryString = ''] = path.split('?');
    const url = new URL(apiUrl, window.location.href);
    url.searchParams.set('route', routePath.replace(/^\/+/, ''));
    new URLSearchParams(queryString).forEach((value, key) => url.searchParams.set(key, value));

    const headers = { ...(options.headers || {}) };
    const token = localStorage.getItem('campusnav-token');
    if (token) headers.Authorization = `Bearer ${token}`;
    if (options.body && typeof options.body !== 'string') {
      headers['Content-Type'] = 'application/json';
      options = { ...options, body: JSON.stringify(options.body) };
    }

    return fetch(url, { ...options, headers }).then(async (response) => {
      const text = await response.text();
      let payload = null;
      if (text) {
        try {
          payload = JSON.parse(text);
        } catch {
          throw new Error('Server mengirim respons yang tidak dapat dibaca.');
        }
      }
      if (!response.ok) {
        throw new Error(payload?.error || `Permintaan gagal (HTTP ${response.status}).`);
      }
      return payload;
    });
  }

  function setText(selector, value) {
    const element = $(selector);
    if (element) element.textContent = value;
  }

  function setMessage(selector, message, isError = false) {
    const element = $(selector);
    if (!element) return;
    element.textContent = message || '';
    element.hidden = !message;
    element.classList.toggle('form-error', isError);
    element.classList.toggle('form-success', !isError && Boolean(message));
  }

  function formatDistance(meters) {
    const value = Number(meters);
    if (!Number.isFinite(value)) return '';
    return value >= 1000 ? `${(value / 1000).toFixed(1)} km` : `${Math.round(value)} m`;
  }

  function initPublicMap() {
    const map = L.map('campus-map', { scrollWheelZoom: true }).setView(DEFAULT_CENTER, 17);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 20
    }).addTo(map);

    const buildingLayer = L.layerGroup().addTo(map);
    const roomLayer = L.layerGroup().addTo(map);
    let userMarker = null;
    let routeLine = null;
    let searchTimer = null;

    function showMapError(message) {
      const error = $('#map-error');
      error.textContent = message || '';
      error.hidden = !message;
    }

    function filteredRooms() {
      const categoryId = $('#category-filter').value;
      const floor = $('#floor-filter').value;
      return state.rooms.filter((room) =>
        (!categoryId || String(room.category_id) === categoryId)
        && (!floor || String(room.lantai) === floor)
      );
    }

    function updateRoute() {
      if (routeLine) {
        map.removeLayer(routeLine);
        routeLine = null;
      }
      if (state.location && state.selectedRoom) {
        routeLine = L.polyline([
          [state.location.latitude, state.location.longitude],
          [Number(state.selectedRoom.latitude), Number(state.selectedRoom.longitude)]
        ], { color: '#f97316', weight: 5, dashArray: '9 10', opacity: 0.9 }).addTo(map);
      }
    }

    function selectBuilding(building) {
      state.selectedBuilding = building;
      state.selectedRoom = null;
      $('#room-detail').hidden = true;
      updateRoute();
      const card = $('#building-card');
      card.innerHTML = `
        <button class="icon-button detail-close" data-action="close-building" aria-label="Tutup gedung">×</button>
        <span class="eyebrow">GEDUNG KAMPUS</span>
        <h2>${escapeHtml(building.nama_gedung)}</h2>
        <p>${escapeHtml(building.kode_gedung)}</p>
        ${building.deskripsi ? `<p>${escapeHtml(building.deskripsi)}</p>` : ''}
        <button class="text-button" data-action="building-rooms" data-id="${Number(building.id)}">Lihat ruangan gedung →</button>`;
      card.hidden = false;
    }

    async function selectRoom(room) {
      state.selectedRoom = room;
      state.selectedBuilding = null;
      $('#building-card').hidden = true;
      $('#search-results').hidden = true;
      $('#room-search').value = '';
      $('#clear-search').hidden = true;
      map.setView([Number(room.latitude), Number(room.longitude)], Math.max(map.getZoom(), 18));
      updateRoute();
      renderRooms();
      const detail = $('#room-detail');
      detail.hidden = false;
      detail.innerHTML = '<div class="detail-body"><p class="muted">Memuat detail ruangan…</p></div>';

      try {
        const result = await api(`/rooms/${room.id}`);
        const image = safeImageUrl(result.foto_url);
        detail.innerHTML = `
          <button class="icon-button detail-close" data-action="close-room" aria-label="Tutup detail">×</button>
          ${image ? `<img class="detail-photo" src="${escapeHtml(image)}" alt="${escapeHtml(result.nama_ruangan)}">` : ''}
          <div class="detail-body">
            <span class="eyebrow">${escapeHtml(result.nama_kategori || 'Direktori ruangan')}</span>
            <h2>${escapeHtml(result.nama_ruangan)}</h2>
            <p class="room-code">${escapeHtml(result.kode_ruangan)}</p>
            <div class="detail-facts">
              <span><b>Gedung</b>${escapeHtml(result.nama_gedung)}</span>
              <span><b>Lantai</b>${escapeHtml(result.lantai)}</span>
              <span><b>Operasional</b>${escapeHtml(result.jam_operasional || 'Belum tersedia')}</span>
            </div>
            ${result.deskripsi ? `<p class="detail-description">${escapeHtml(result.deskripsi)}</p>` : ''}
            <div class="schedule-section">
              <h3>Jadwal mata kuliah</h3>
              ${result.schedules.length
                ? `<div class="schedule-list">${result.schedules.map((schedule) => `
                    <div class="schedule-row">
                      <span><b>${escapeHtml(schedule.nama_mk)}</b><small>${escapeHtml(schedule.kode_mk)} · ${escapeHtml(schedule.hari)}</small></span>
                      <time>${escapeHtml(String(schedule.jam_mulai).slice(0, 5))}–${escapeHtml(String(schedule.jam_selesai).slice(0, 5))}</time>
                    </div>`).join('')}</div>`
                : '<p class="muted">Belum ada jadwal terdaftar.</p>'}
            </div>
            <button class="primary-button detail-route" data-action="navigate-room">Arahkan ke ruangan</button>
          </div>`;
        detail.querySelector('[data-action="navigate-room"]').addEventListener('click', () => {
          if (!state.location) locateUser(result);
          else updateRoute();
        });
      } catch (error) {
        detail.innerHTML = `
          <button class="icon-button detail-close" data-action="close-room" aria-label="Tutup detail">×</button>
          <div class="detail-body"><p class="form-error">${escapeHtml(error.message)}</p></div>`;
      }
    }

    function renderBuildings() {
      buildingLayer.clearLayers();
      const buildingIcon = L.divIcon({
        className: 'building-pin-wrap',
        html: '<span class="building-pin"><i></i></span>',
        iconSize: [32, 38],
        iconAnchor: [16, 34]
      });

      state.buildings.forEach((building) => {
        if (building.boundary) {
          L.geoJSON(building.boundary, {
            style: { color: '#1e3a8a', weight: 2, fillColor: '#0284c7', fillOpacity: 0.12 },
            onEachFeature: (_feature, layer) => layer.on('click', () => selectBuilding(building))
          }).addTo(buildingLayer);
        }
        L.marker([Number(building.latitude), Number(building.longitude)], { icon: buildingIcon })
          .bindTooltip(escapeHtml(building.nama_gedung))
          .on('click', () => selectBuilding(building))
          .addTo(buildingLayer);
      });
    }

    function renderDirectory() {
      const rooms = filteredRooms();
      const container = $('#directory-rooms');
      container.innerHTML = rooms.slice(0, 30).map((room) => `
        <button class="directory-item" data-room-id="${Number(room.id)}">
          <span class="room-marker">⌖</span>
          <span class="directory-copy"><b>${escapeHtml(room.nama_ruangan)}</b>
            <small>${escapeHtml(room.kode_ruangan)} <i>·</i> ${escapeHtml(room.nama_gedung)}</small></span>
          <span class="floor-tag">L${escapeHtml(room.lantai)}</span>
        </button>`).join('');
      $('#directory-empty').hidden = rooms.length > 0;
      setText('#directory-count', String(rooms.length));
      setText('#filtered-count', `${rooms.length} RUANG`);
      if (rooms.length > 30) {
        container.insertAdjacentHTML('beforeend', `<p class="muted list-message">Daftar dibatasi 30 dari ${rooms.length} ruangan.</p>`);
      }
    }

    function renderRooms() {
      roomLayer.clearLayers();
      filteredRooms().forEach((room) => {
        const isSelected = state.selectedRoom && Number(state.selectedRoom.id) === Number(room.id);
        L.circleMarker([Number(room.latitude), Number(room.longitude)], {
          radius: isSelected ? 9 : 6,
          color: '#fff',
          weight: 2,
          fillColor: isSelected ? '#f97316' : '#0284c7',
          fillOpacity: 1
        }).bindTooltip(`${escapeHtml(room.nama_ruangan)} · ${escapeHtml(room.kode_ruangan)}`)
          .on('click', () => selectRoom(room))
          .addTo(roomLayer);
      });
      renderDirectory();
    }

    function loadFilters() {
      const category = $('#category-filter');
      category.innerHTML = '<option value="">Semua fasilitas</option>' + state.categories
        .map((item) => `<option value="${Number(item.id)}">${escapeHtml(item.nama_kategori)}</option>`)
        .join('');
      const floors = [...new Set(state.rooms.map((room) => Number(room.lantai)))].sort((a, b) => a - b);
      $('#floor-filter').innerHTML = '<option value="">Semua</option>' + floors
        .map((floor) => `<option value="${floor}">Lantai ${floor}</option>`).join('');
    }

    async function locateUser(targetRoom = null) {
      const message = $('#location-message');
      message.hidden = false;
      message.textContent = '';
      if (!navigator.geolocation) {
        message.textContent = 'Browser ini tidak mendukung geolokasi.';
        return;
      }
      navigator.geolocation.getCurrentPosition(async ({ coords }) => {
        state.location = { latitude: coords.latitude, longitude: coords.longitude };
        if (userMarker) map.removeLayer(userMarker);
        userMarker = L.circleMarker([coords.latitude, coords.longitude], {
          radius: 8,
          color: '#fff',
          weight: 3,
          fillColor: '#2563eb',
          fillOpacity: 1
        }).bindTooltip('Lokasi Anda').addTo(map);
        map.flyTo([coords.latitude, coords.longitude], Math.max(map.getZoom(), 17), { duration: 0.7 });
        message.textContent = 'Menghitung ruangan terdekat…';
        try {
          const nearest = await api(`/navigation/nearest?lat=${coords.latitude}&lng=${coords.longitude}`);
          message.textContent = `Tujuan terdekat berjarak ${formatDistance(nearest.distance_meters)}.`;
          message.classList.add('success-note');
          if (!targetRoom) await selectRoom(nearest);
          else updateRoute();
        } catch (error) {
          message.textContent = error.message;
          message.classList.remove('success-note');
        }
      }, (error) => {
        const messages = {
          1: 'Izin lokasi ditolak. Aktifkan izin lokasi untuk menggunakan fitur ini.',
          2: 'Lokasi tidak dapat ditentukan. Coba lagi di area terbuka.',
          3: 'Permintaan lokasi melewati batas waktu.'
        };
        message.textContent = messages[error.code] || 'Lokasi tidak dapat diakses.';
      }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 30000 });
    }

    $('#category-filter').addEventListener('change', renderRooms);
    $('#floor-filter').addEventListener('change', renderRooms);
    $('#location-button').addEventListener('click', () => locateUser());
    $('#map-locate').addEventListener('click', () => locateUser());
    $('#clear-search').addEventListener('click', () => {
      $('#room-search').value = '';
      $('#clear-search').hidden = true;
      $('#search-results').hidden = true;
    });
    $('#room-search').addEventListener('input', (event) => {
      const query = event.target.value.trim();
      $('#clear-search').hidden = !query;
      window.clearTimeout(searchTimer);
      if (query.length < 2) {
        $('#search-results').hidden = true;
        return;
      }
      searchTimer = window.setTimeout(async () => {
        try {
          const results = await api(`/search?q=${encodeURIComponent(query)}`);
          const list = $('#search-results');
          list.innerHTML = results.length
            ? results.map((room) => `
              <button type="button" data-room-id="${Number(room.id)}">
                <span class="result-symbol">⌖</span>
                <span><b>${escapeHtml(room.nama_ruangan)}</b><small>${escapeHtml(room.kode_ruangan)} · ${escapeHtml(room.nama_gedung)} · Lt. ${escapeHtml(room.lantai)}</small></span>
                <span class="result-arrow">↗</span>
              </button>`).join('')
            : '<div class="empty-results">Tidak ada hasil yang cocok.</div>';
          list.hidden = false;
          list.querySelectorAll('[data-room-id]').forEach((button) => {
            button.addEventListener('click', () => {
              const room = results.find((item) => Number(item.id) === Number(button.dataset.roomId));
              if (room) selectRoom(room);
            });
          });
        } catch (error) {
          showMapError(error.message);
        }
      }, 250);
    });
    $('#directory-rooms').addEventListener('click', (event) => {
      const button = event.target.closest('[data-room-id]');
      if (!button) return;
      const room = state.rooms.find((item) => Number(item.id) === Number(button.dataset.roomId));
      if (room) selectRoom(room);
    });
    $('#building-card').addEventListener('click', (event) => {
      if (event.target.closest('[data-action="close-building"]')) {
        $('#building-card').hidden = true;
      }
      if (event.target.closest('[data-action="building-rooms"]')) {
        const room = state.rooms.find((item) => Number(item.building_id) === Number(state.selectedBuilding?.id));
        if (room) selectRoom(room);
      }
    });
    $('#room-detail').addEventListener('click', (event) => {
      if (event.target.closest('[data-action="close-room"]')) {
        $('#room-detail').hidden = true;
        state.selectedRoom = null;
        updateRoute();
        renderRooms();
      }
    });

    Promise.all([api('/map'), api('/categories')])
      .then(([mapData, categories]) => {
        state.buildings = mapData.buildings || [];
        state.rooms = mapData.rooms || [];
        state.categories = categories || [];
        loadFilters();
        renderBuildings();
        renderRooms();
        showMapError('');
        window.setTimeout(() => map.invalidateSize(), 100);
      })
      .catch((error) => showMapError(error.message));
  }

  function initLogin() {
    $('#login-form').addEventListener('submit', async (event) => {
      event.preventDefault();
      const form = new FormData(event.currentTarget);
      const button = event.currentTarget.querySelector('button[type="submit"]');
      button.disabled = true;
      button.textContent = 'Memverifikasi…';
      setMessage('#login-error', '');
      try {
        const result = await api('/auth/login', {
          method: 'POST',
          body: {
            username: form.get('username'),
            password: form.get('password')
          }
        });
        localStorage.setItem('campusnav-token', result.token);
        localStorage.setItem('campusnav-user', JSON.stringify(result.user));
        window.location.href = `${baseUrl}?page=admin`;
      } catch (error) {
        setMessage('#login-error', error.message, true);
      } finally {
        button.disabled = false;
        button.innerHTML = 'Masuk ke dashboard <span>→</span>';
      }
    });
  }

  async function initAdmin() {
    const token = localStorage.getItem('campusnav-token');
    if (!token) {
      window.location.replace(`${baseUrl}?page=admin/login`);
      return;
    }

    try {
      const result = await api('/auth/me');
      state.user = result.user;
    } catch {
      localStorage.removeItem('campusnav-token');
      localStorage.removeItem('campusnav-user');
      window.location.replace(`${baseUrl}?page=admin/login`);
      return;
    }

    const allowed = Object.entries(RESOURCES)
      .filter(([, config]) => config.roles.includes(state.user.role));
    if (!allowed.length) {
      setMessage('#admin-message', 'Akun ini tidak memiliki akses ke modul administrasi.', true);
      return;
    }
    state.activeResource = allowed[0][0];
    setText('#admin-name', state.user.nama_lengkap || state.user.username);
    setText('#admin-avatar', (state.user.nama_lengkap || 'A').slice(0, 1));
    setText('#admin-role', state.user.role.replace('_', ' '));

    $('#admin-nav').innerHTML = allowed.map(([key, config]) => `
      <button type="button" data-resource="${key}"><span class="nav-glyph">${({
        buildings: '⌂', rooms: '▦', categories: '◈', schedules: '◷'
      })[key]}</span>${escapeHtml(config.title)}</button>`).join('');
    $('#admin-nav').addEventListener('click', (event) => {
      const button = event.target.closest('[data-resource]');
      if (!button) return;
      state.activeResource = button.dataset.resource;
      state.editingId = null;
      $('#admin-message').hidden = true;
      renderAdmin();
    });
    $('#logout-button').addEventListener('click', () => {
      localStorage.removeItem('campusnav-token');
      localStorage.removeItem('campusnav-user');
      window.location.href = `${baseUrl}?page=admin/login`;
    });
    $('#refresh-button').addEventListener('click', loadRows);
    $('#cancel-edit').addEventListener('click', () => {
      state.editingId = null;
      renderAdmin();
    });
    $('#crud-form').addEventListener('submit', saveAdminRow);
    $('#table-body').addEventListener('click', handleTableAction);

    try {
      const [mapData, categories] = await Promise.all([api('/map'), api('/categories')]);
      state.lookups = {
        buildings: mapData.buildings || [],
        rooms: mapData.rooms || [],
        categories: categories || []
      };
    } catch (error) {
      setMessage('#admin-message', error.message, true);
    }
    await renderAdmin();
  }

  function renderAdmin() {
    const resourceName = state.activeResource;
    const config = RESOURCES[resourceName];
    const navButtons = $$('#admin-nav [data-resource]');
    navButtons.forEach((button) => button.classList.toggle('active', button.dataset.resource === resourceName));
    setText('#admin-breadcrumb', config.title);
    setText('#admin-title', `Manajemen ${config.title.toLowerCase()}`);
    setText('#resource-title', config.title);
    setText('#form-title', state.editingId
      ? `Ubah ${config.title.toLowerCase()}`
      : `Tambah ${config.title.toLowerCase()}`);
    setText('#form-eyebrow', state.editingId ? 'PERBARUI DATA' : 'INPUT BARU');
    $('#cancel-edit').hidden = !state.editingId;

    $('#table-head').innerHTML = `<tr>${config.columns.map((field) => `
      <th>${escapeHtml(config.fields.find((item) => item[0] === field)?.[1] || field)}</th>`).join('')}
      <th class="actions-head">AKSI</th></tr>`;
    renderTable();
    renderForm();
    return loadRows();
  }

  function renderTable() {
    const config = RESOURCES[state.activeResource];
    setText('#row-count', String(state.rows.length));
    setText('#table-foot', `Menampilkan ${state.rows.length} data`);
    if (!state.rows.length) {
      $('#table-body').innerHTML = `<tr><td class="empty-table" colspan="${config.columns.length + 1}">Belum ada data ${escapeHtml(config.title.toLowerCase())}.</td></tr>`;
      return;
    }
    $('#table-body').innerHTML = state.rows.map((row) => `
      <tr data-row-id="${Number(row.id)}">
        ${config.columns.map((field) => `<td>${escapeHtml(formatCell(row, field))}</td>`).join('')}
        <td><div class="row-actions">
          <button type="button" data-action="edit">Ubah</button>
          <button type="button" class="delete-action" data-action="delete">Hapus</button>
        </div></td>
      </tr>`).join('');
  }

  function formatCell(row, field) {
    if (field === 'building_id') {
      return state.lookups.buildings.find((item) => Number(item.id) === Number(row[field]))?.nama_gedung || `#${row[field]}`;
    }
    if (field === 'category_id') {
      return state.lookups.categories.find((item) => Number(item.id) === Number(row[field]))?.nama_kategori || `#${row[field]}`;
    }
    if (field === 'room_id') {
      const room = state.lookups.rooms.find((item) => Number(item.id) === Number(row[field]));
      return room ? `${room.kode_ruangan} · ${room.nama_ruangan}` : `#${row[field]}`;
    }
    if (field === 'latitude' || field === 'longitude') return Number(row[field]).toFixed(5);
    return row[field] ?? '—';
  }

  function renderForm(row = null) {
    const config = RESOURCES[state.activeResource];
    const form = $('#crud-form');
    const values = {};
    for (const [field] of config.fields) {
      const value = row?.[field];
      values[field] = value == null ? (field === 'lantai' ? 1 : '') : String(value).slice(0, field.startsWith('jam_') ? 5 : undefined);
    }

    form.innerHTML = config.fields.map(([field, label, type, required]) => {
      const full = type === 'textarea' ? ' field-full' : '';
      const requiredMark = required ? '<i> *</i>' : '';
      if (type === 'textarea') {
        return `<label class="form-field${full}"><span>${escapeHtml(label)}${requiredMark}</span>
          <textarea name="${field}" rows="3" ${required ? 'required' : ''}>${escapeHtml(values[field])}</textarea></label>`;
      }
      if (['building', 'category', 'room', 'day'].includes(type)) {
        let options = [];
        if (type === 'building') options = state.lookups.buildings.map((item) => [item.id, item.nama_gedung]);
        if (type === 'category') options = state.lookups.categories.map((item) => [item.id, item.nama_kategori]);
        if (type === 'room') options = state.lookups.rooms.map((item) => [item.id, `${item.kode_ruangan} · ${item.nama_ruangan}`]);
        if (type === 'day') options = DAYS.map((day) => [day, day]);
        const prompt = type === 'day' ? 'Pilih hari' : `Pilih ${label.toLowerCase()}`;
        return `<label class="form-field"><span>${escapeHtml(label)}${requiredMark}</span>
          <select name="${field}" ${required ? 'required' : ''}>
            <option value="">${escapeHtml(prompt)}</option>
            ${options.map(([value, name]) => `<option value="${escapeHtml(value)}" ${String(value) === String(values[field]) ? 'selected' : ''}>${escapeHtml(name)}</option>`).join('')}
          </select></label>`;
      }
      const minMax = type === 'number' && field === 'latitude'
        ? 'min="-90" max="90" step="any"'
        : type === 'number' && field === 'longitude'
          ? 'min="-180" max="180" step="any"'
          : type === 'number' && field === 'lantai'
            ? 'step="1"'
            : '';
      return `<label class="form-field"><span>${escapeHtml(label)}${requiredMark}</span>
        <input name="${field}" type="${type}" value="${escapeHtml(values[field])}" ${minMax} ${required ? 'required' : ''}></label>`;
    }).join('');

    if (config.fields.some(([field]) => field === 'latitude')) {
      form.insertAdjacentHTML('beforeend', `
        <div class="coordinate-picker field-full">
          <div class="campus-map" id="coordinate-map"></div>
          <span>Klik peta untuk memilih titik koordinat.</span>
        </div>`);
      initCoordinatePicker(Number(values.latitude) || DEFAULT_CENTER[0], Number(values.longitude) || DEFAULT_CENTER[1]);
    }
    form.insertAdjacentHTML('beforeend', `
      <div class="form-actions field-full">
        <button class="primary-button" type="submit">${state.editingId ? 'Simpan perubahan' : `Tambah ${escapeHtml(config.title.toLowerCase())}`} <span>→</span></button>
        ${!state.editingId ? '<button class="secondary-button" type="reset">Kosongkan</button>' : ''}
      </div>`);
  }

  function initCoordinatePicker(latitude, longitude) {
    const map = L.map('coordinate-map', { zoomControl: false, scrollWheelZoom: false })
      .setView([latitude, longitude], 17);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap',
      maxZoom: 20
    }).addTo(map);
    let marker = L.marker([latitude, longitude]).addTo(map);
    map.on('click', (event) => {
      const lat = event.latlng.lat.toFixed(8);
      const lng = event.latlng.lng.toFixed(8);
      $('#crud-form [name="latitude"]').value = lat;
      $('#crud-form [name="longitude"]').value = lng;
      marker.setLatLng(event.latlng);
    });
    window.setTimeout(() => map.invalidateSize(), 100);
  }

  async function loadRows() {
    try {
      state.rows = await api(`/admin/${state.activeResource}`);
      renderTable();
      setMessage('#admin-message', '');
    } catch (error) {
      setMessage('#admin-message', error.message, true);
    }
  }

  async function saveAdminRow(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const button = form.querySelector('button[type="submit"]');
    button.disabled = true;
    const data = Object.fromEntries(new FormData(form).entries());
    for (const field of ['latitude', 'longitude', 'building_id', 'category_id', 'room_id', 'lantai']) {
      if (data[field] !== undefined && data[field] !== '') data[field] = Number(data[field]);
    }
    try {
      await api(`/admin/${state.activeResource}${state.editingId ? `/${state.editingId}` : ''}`, {
        method: state.editingId ? 'PUT' : 'POST',
        body: data
      });
      setMessage('#admin-message', state.editingId ? 'Perubahan berhasil disimpan.' : 'Data baru berhasil ditambahkan.');
      state.editingId = null;
      if (['buildings', 'rooms', 'categories'].includes(state.activeResource)) {
        const [mapData, categories] = await Promise.all([api('/map'), api('/categories')]);
        state.lookups = { buildings: mapData.buildings, rooms: mapData.rooms, categories };
      }
      renderForm();
      await loadRows();
    } catch (error) {
      setMessage('#admin-message', error.message, true);
    } finally {
      button.disabled = false;
    }
  }

  async function handleTableAction(event) {
    const button = event.target.closest('[data-action]');
    const rowElement = event.target.closest('[data-row-id]');
    if (!button || !rowElement) return;
    const row = state.rows.find((item) => Number(item.id) === Number(rowElement.dataset.rowId));
    if (!row) return;
    if (button.dataset.action === 'edit') {
      state.editingId = Number(row.id);
      renderForm(row);
      $('#crud-form-card')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      $('#form-title').textContent = `Ubah ${RESOURCES[state.activeResource].title.toLowerCase()}`;
      $('#form-eyebrow').textContent = 'PERBARUI DATA';
      $('#cancel-edit').hidden = false;
      return;
    }
    const label = row.nama_ruangan || row.nama_gedung || row.nama_kategori || row.nama_mk || row.kode_gedung || row.kode_ruangan;
    if (!window.confirm(`Hapus data "${label}"?`)) return;
    try {
      await api(`/admin/${state.activeResource}/${row.id}`, { method: 'DELETE' });
      setMessage('#admin-message', 'Data berhasil dihapus.');
      if (['buildings', 'rooms', 'categories'].includes(state.activeResource)) {
        const [mapData, categories] = await Promise.all([api('/map'), api('/categories')]);
        state.lookups = { buildings: mapData.buildings, rooms: mapData.rooms, categories };
      }
      await loadRows();
    } catch (error) {
      setMessage('#admin-message', error.message, true);
    }
  }

  if (page === 'map') initPublicMap();
  if (page === 'admin/login') initLogin();
  if (page === 'admin') initAdmin();
})();
