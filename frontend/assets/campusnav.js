(() => {
  'use strict';

  const page = document.body.dataset.page;
  const baseUrl = window.CAMPUSNAV.baseUrl;
  const apiUrl = window.CAMPUSNAV.apiUrl;
  const ADMIN_ROLES = ['super_admin', 'admin_sarpras', 'operator'];
  const DEFAULT_CENTER = [-2.0709276, 106.0787598];
  const CAMPUS_B_CENTER = [-2.1456, 106.1498];
  const CAMPUS_ORIGIN_LIMIT_METERS = 2000;
  const OSM_TILES = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
  const ESRI_IMAGERY_TILES = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
  const ESRI_LABEL_TILES = 'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}';
  const DAYS = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  const ROLE_LABELS = {
    user: 'Pengguna',
    operator: 'Operator',
    admin_sarpras: 'Admin Sarpras',
    super_admin: 'Super Admin',
    Administrator: 'Super Admin'
  };
  const RESOURCES = {
    users: {
      title: 'Pengaturan Admin',
      roles: ['super_admin', 'admin_sarpras'],
      fields: [
        ['username', 'Username', 'text', true],
        ['email', 'Email', 'email', true],
        ['nama_lengkap', 'Nama lengkap', 'text', true],
        ['role', 'Peran akun', 'role', true],
        ['is_active', 'Status akun', 'account-status', true],
        ['password', 'Password (min. 12 karakter)', 'password', false]
      ],
      columns: ['username', 'nama_lengkap', 'email', 'role', 'is_active']
    },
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
        ['nama_dosen', 'Nama dosen', 'text', false],
        ['hari', 'Hari', 'day', true],
        ['jam_mulai', 'Jam mulai', 'time', true],
        ['jam_selesai', 'Jam selesai', 'time', true]
      ],
      columns: ['kode_mk', 'nama_mk', 'nama_dosen', 'room_id', 'hari', 'jam_mulai']
    },
    nodes: {
      title: 'Titik Navigasi',
      roles: ['super_admin', 'admin_sarpras'],
      fields: [
        ['nama_node', 'Nama titik', 'text', true],
        ['building_id', 'Gedung', 'building', false],
        ['lantai', 'Lantai', 'number', false],
        ['latitude', 'Latitude', 'number', true],
        ['longitude', 'Longitude', 'number', true],
        ['deskripsi', 'Deskripsi', 'textarea', false]
      ],
      columns: ['nama_node', 'building_id', 'lantai', 'latitude', 'longitude']
    },
    edges: {
      title: 'Jalur Navigasi',
      roles: ['super_admin', 'admin_sarpras'],
      fields: [
        ['from_node_id', 'Titik awal', 'node', true],
        ['to_node_id', 'Titik tujuan', 'node', true],
        ['distance_meters', 'Jarak (meter)', 'number', true],
        ['is_bidirectional', 'Arah jalur', 'direction', true],
        ['deskripsi', 'Deskripsi', 'textarea', false]
      ],
      columns: ['from_node_id', 'to_node_id', 'distance_meters', 'is_bidirectional']
    }
  };

  const state = {
    buildings: [],
    rooms: [],
    categories: [],
    schedules: [],
    selectedRoom: null,
    selectedSchedule: null,
    selectedBuilding: null,
    location: null,
    routeEnabled: false,
    activeResource: 'rooms',
    editingId: null,
    user: null,
    rows: [],
    stats: null,
    search: '',
    buildingFilter: '',
    categoryFilter: '',
    pendingDelete: null,
    lookups: { buildings: [], rooms: [], categories: [], nodes: [] }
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

  function configureMapDashboardLink() {
    const link = $('#map-dashboard-link');
    const label = $('#map-dashboard-label');
    if (!link || !label || !localStorage.getItem('campusnav-token')) return;

    api('/auth/me')
      .then(({ user }) => {
        const role = normalizeRole(user?.role);
        const isAdmin = ADMIN_ROLES.includes(role);
        if (!isAdmin && role !== 'user') throw new Error('Peran akun tidak dikenali.');
        link.href = isAdmin ? `${baseUrl}?page=admin` : `${baseUrl}?page=dashboard`;
        label.textContent = 'Dashboard';
        link.setAttribute(
          'aria-label',
          isAdmin ? 'Kembali ke dashboard administrasi' : 'Kembali ke dashboard akun'
        );
      })
      .catch(() => {
        localStorage.removeItem('campusnav-token');
        localStorage.removeItem('campusnav-user');
        link.href = `${baseUrl}?page=admin/login`;
        label.textContent = 'Masuk';
        link.setAttribute('aria-label', 'Masuk akun pengguna atau admin');
      });
  }

  function normalizeRole(role) {
    const normalized = String(role || '').trim().toLowerCase();
    if (['administrator', 'super admin', 'superadmin'].includes(normalized)) {
      return 'super_admin';
    }
    if (['admin', 'admin sarpras', 'admin-sarpras'].includes(normalized)) {
      return 'admin_sarpras';
    }
    return normalized;
  }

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

  function loadGoogleMapsApi(apiKey) {
    if (window.google?.maps?.Map) return Promise.resolve(window.google.maps);
    if (window.CAMPUSNAV.googleMapsPromise) return window.CAMPUSNAV.googleMapsPromise;

    window.CAMPUSNAV.googleMapsPromise = new Promise((resolve, reject) => {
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
      window.gm_authFailure = () => {
        window.CAMPUSNAV.onGoogleMapsAuthFailure?.();
        finish(new Error('Google Maps menolak API key atau referrer ini.'));
      };
      document.head.appendChild(script);
    });
    return window.CAMPUSNAV.googleMapsPromise;
  }

  function initPublicMap() {
    configureMapDashboardLink();
    const map = L.map('leaflet-campus-map', { scrollWheelZoom: true }).setView(DEFAULT_CENTER, 17);
    const roadLayer = L.tileLayer(OSM_TILES, {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 20
    }).addTo(map);
    const satelliteLayer = L.tileLayer(ESRI_IMAGERY_TILES, {
      attribution: 'Tiles &copy; Esri — Source: Esri, Maxar, Earthstar Geographics',
      maxZoom: 19
    });
    const hybridLabels = L.tileLayer(ESRI_LABEL_TILES, {
      attribution: 'Labels &copy; Esri',
      maxZoom: 19
    });

    const buildingLayer = L.layerGroup().addTo(map);
    const roomLayer = L.layerGroup().addTo(map);
    let userMarker = null;
    let googleUserMarker = null;
    let routeLine = null;
    let googleRouteLine = null;
    let routeRequestId = 0;
    let locationRequestId = 0;
    let locationWatchId = null;
    let navigationGraphPromise = null;
    let googleMap = null;
    let googleDirectionsService = null;
    let googleDirectionsRenderer = null;
    let googleBoundaryLayer = null;
    let googleMarkers = [];
    let googleActive = false;
    let currentMapType = 'roadmap';
    let routeMode = 'WALKING';
    let outsideCampus = false;
    let simulatedCampusLocation = false;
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

    function showProviderStatus(message) {
      setText('#map-provider-status', message);
    }

    function showRouteStatus(message, isError = false) {
      const summary = $('#route-summary');
      summary.textContent = message || '';
      summary.classList.toggle('form-error', isError);
      summary.classList.toggle('success-note', !isError && Boolean(message));
    }

    function distanceToNearestCampus(point) {
      return Math.min(
        distanceMeters(point, { latitude: DEFAULT_CENTER[0], longitude: DEFAULT_CENTER[1] }),
        distanceMeters(point, { latitude: CAMPUS_B_CENTER[0], longitude: CAMPUS_B_CENTER[1] })
      );
    }

    function campusCenterForRoom(room) {
      const isCampusB = String(room?.kode_ruangan || '').startsWith('KAMPUS-B-')
        || String(room?.kode_gedung || '').startsWith('KAMPUS-B');
      return isCampusB ? CAMPUS_B_CENTER : DEFAULT_CENTER;
    }

    function distanceToRouteCampus(point, room = state.selectedRoom) {
      if (!room) return distanceToNearestCampus(point);
      const center = campusCenterForRoom(room);
      return distanceMeters(point, { latitude: center[0], longitude: center[1] });
    }

    function geolocationErrorMessage(error) {
      const messages = {
        1: 'Izin lokasi ditolak. Aktifkan izin lokasi browser untuk menggunakan GPS.',
        2: 'Lokasi tidak dapat ditentukan. Pastikan GPS aktif dan coba di area terbuka.',
        3: 'Permintaan lokasi melewati batas waktu. Coba lagi.'
      };
      return messages[error.code] || 'Lokasi tidak dapat diakses. Periksa pengaturan GPS browser Anda.';
    }

    function loadNavigationGraph() {
      if (!navigationGraphPromise) {
        navigationGraphPromise = api('/navigation/graph').then((graph) => {
          if (!Array.isArray(graph?.nodes) || !Array.isArray(graph?.edges)) {
            throw new Error('Respons graf navigasi tidak valid.');
          }
          return graph;
        }).catch((error) => {
          navigationGraphPromise = null;
          throw error;
        });
      }
      return navigationGraphPromise;
    }

    function clearGoogleOverlays() {
      googleMarkers.forEach((marker) => marker.setMap(null));
      googleMarkers = [];
      googleBoundaryLayer?.setMap(null);
      googleBoundaryLayer = null;
    }

    function renderGoogleOverlays() {
      if (!googleMap || !window.google?.maps) return;
      clearGoogleOverlays();
      const google = window.google.maps;
      googleBoundaryLayer = new google.Data({ map: googleMap });
      googleBoundaryLayer.setStyle({
        strokeColor: '#1e3a8a',
        strokeWeight: 2,
        fillColor: '#0284c7',
        fillOpacity: 0.12
      });
      googleBoundaryLayer.addListener('click', (event) => {
        const buildingId = Number(event.feature.getProperty('buildingId'));
        const building = state.buildings.find((item) => Number(item.id) === buildingId);
        if (building) selectBuilding(building);
      });

      state.buildings.forEach((building) => {
        const marker = new google.Marker({
          map: googleMap,
          position: { lat: Number(building.latitude), lng: Number(building.longitude) },
          title: `${building.nama_gedung} · ${building.kode_gedung}`
        });
        marker.addListener('click', () => selectBuilding(building));
        googleMarkers.push(marker);
        if (building.boundary) {
          const feature = building.boundary.type === 'Feature'
            ? {
                ...building.boundary,
                properties: { ...(building.boundary.properties || {}), buildingId: Number(building.id) }
              }
            : {
                type: 'Feature',
                properties: { buildingId: Number(building.id) },
                geometry: building.boundary
              };
          googleBoundaryLayer.addGeoJson(feature);
        }
      });

      filteredRooms().forEach((room) => {
        const marker = new google.Marker({
          map: googleMap,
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
        marker.addListener('click', () => selectRoom(room));
        googleMarkers.push(marker);
      });
    }

    function setMapType(mapType) {
      currentMapType = mapType;
      if (googleActive && googleMap) {
        googleMap.setMapTypeId(mapType);
        return;
      }
      [roadLayer, satelliteLayer, hybridLabels].forEach((layer) => {
        if (map.hasLayer(layer)) map.removeLayer(layer);
      });
      if (mapType === 'roadmap') {
        roadLayer.addTo(map);
      } else {
        satelliteLayer.addTo(map);
        if (mapType === 'hybrid') hybridLabels.addTo(map);
      }
    }

    function setMapFocus(point) {
      if (googleActive && googleMap) {
        googleMap.panTo(point);
        googleMap.setZoom(17);
      } else {
        map.flyTo([point.lat, point.lng], 17, { duration: 0.6 });
      }
    }

    function showUserMarker(point, followMap = true) {
      state.location = point;
      if (userMarker) map.removeLayer(userMarker);
      userMarker = L.circleMarker([point.latitude, point.longitude], {
        radius: 9,
        color: '#fff',
        weight: 3,
        fillColor: simulatedCampusLocation ? '#f97316' : '#2563eb',
        fillOpacity: 1
      }).bindTooltip(simulatedCampusLocation ? 'Titik awal simulasi UBB' : 'Lokasi Anda').addTo(map);
      googleUserMarker?.setMap(null);
      if (googleActive && googleMap && window.google?.maps) {
        googleUserMarker = new window.google.maps.Marker({
          map: googleMap,
          position: { lat: point.latitude, lng: point.longitude },
          title: simulatedCampusLocation ? 'Titik awal simulasi UBB' : 'Lokasi Anda',
          icon: {
            path: window.google.maps.SymbolPath.CIRCLE,
            scale: 9,
            fillColor: simulatedCampusLocation ? '#f97316' : '#2563eb',
            fillOpacity: 1,
            strokeColor: '#ffffff',
            strokeWeight: 3
          }
        });
        if (followMap) googleMap.panTo({ lat: point.latitude, lng: point.longitude });
      } else if (followMap) {
        map.flyTo([point.latitude, point.longitude], Math.max(map.getZoom(), 17), { duration: 0.7 });
      }
    }

    async function drawOsrmRoute(requestId, fallbackNote = '') {
      const origin = state.location;
      const destination = state.selectedRoom;
      const coordinatePair = `${origin.longitude},${origin.latitude};${destination.longitude},${destination.latitude}`;
      const response = await fetch(
        `https://router.project-osrm.org/route/v1/driving/${coordinatePair}?overview=full&geometries=geojson&steps=false`
      );
      if (!response.ok) throw new Error(`OSRM mengembalikan HTTP ${response.status}.`);
      const result = await response.json();
      if (result.code !== 'Ok' || !result.routes?.length) {
        throw new Error(result.message || 'OSRM tidak menemukan jalur jalan untuk titik ini.');
      }
      if (requestId !== routeRequestId) return;
      const route = result.routes[0];
      const coordinates = route.geometry.coordinates.map(([longitude, latitude]) => ({ lat: latitude, lng: longitude }));
      if (googleActive && googleMap && window.google?.maps) {
        googleRouteLine = new window.google.maps.Polyline({
          path: coordinates,
          strokeColor: '#f97316',
          strokeWeight: 5,
          strokeOpacity: 0.92
        });
        googleRouteLine.setMap(googleMap);
        const bounds = new window.google.maps.LatLngBounds();
        coordinates.forEach((point) => bounds.extend(point));
        googleMap.fitBounds(bounds, 40);
      } else {
        routeLine = L.polyline(
          coordinates.map((point) => [point.lat, point.lng]),
          { color: '#f97316', weight: 5, opacity: 0.92 }
        ).addTo(map);
        map.fitBounds(routeLine.getBounds(), { padding: [40, 40] });
      }
      const note = fallbackNote ? `${fallbackNote} ` : '';
      const routeLabel = routeMode === 'WALKING'
        ? 'Rute jalan umum perkiraan (OSRM profil kendaraan)'
        : 'Rute OSRM';
      showRouteStatus(`${note}${routeLabel} · ${formatDistance(route.distance)} · sekitar ${Math.max(1, Math.round(route.duration / 60))} menit.`);
    }

    function drawDirectionsFallback(requestId, reason) {
      const drawOsrmFallback = () => {
        drawOsrmRoute(requestId, reason).catch((error) => {
          if (requestId === routeRequestId) showRouteStatus(`Rute tidak tersedia: ${error.message}`, true);
        });
      };

      if (googleActive && googleDirectionsService && window.google?.maps) {
        googleDirectionsService.route({
          origin: { lat: state.location.latitude, lng: state.location.longitude },
          destination: {
            lat: Number(state.selectedRoom.latitude),
            lng: Number(state.selectedRoom.longitude)
          },
          travelMode: window.google.maps.TravelMode.WALKING
        }, (result, status) => {
          if (requestId !== routeRequestId) return;
          if (status === 'OK' && result?.routes?.[0]?.legs?.length) {
            googleDirectionsRenderer.setDirections(result);
            const leg = result.routes[0].legs[0];
            showRouteStatus(`${reason} Google Maps jalan kaki · ${leg.distance.text} · sekitar ${leg.duration.text}.`);
            return;
          }
          drawOsrmFallback();
        });
        return;
      }

      drawOsrmFallback();
    }

    async function drawNavigationGraphRoute(requestId) {
      const [routing, graph] = await Promise.all([
        import(window.CAMPUSNAV.navigationRoutingUrl),
        loadNavigationGraph()
      ]);
      if (requestId !== routeRequestId) return;
      if (!Array.isArray(graph?.nodes) || !graph.nodes.length) {
        throw new Error('Data titik dan jalur navigasi belum tersedia. Admin perlu mengisi graf jalur pejalan kaki terlebih dahulu.');
      }

      const route = routing.findShortestRoute(
        graph.nodes,
        graph.edges,
        state.location,
        state.selectedRoom
      );
      if (!route) {
        throw new Error('Tidak ada jalur pejalan kaki yang menghubungkan lokasi Anda dengan ruangan ini.');
      }
      if (requestId !== routeRequestId) return;

      const routeCoordinates = route.coordinates.map(([latitude, longitude]) => [latitude, longitude]);
      routeLine = L.polyline(routeCoordinates, {
        color: '#7c3aed',
        weight: 6,
        opacity: 0.94,
        lineCap: 'round',
        lineJoin: 'round'
      }).addTo(map);
      map.fitBounds(routeLine.getBounds(), { padding: [40, 40] });

      if (googleActive && googleMap && window.google?.maps) {
        googleRouteLine = new window.google.maps.Polyline({
          path: routeCoordinates.map(([latitude, longitude]) => ({ lat: latitude, lng: longitude })),
          strokeColor: '#7c3aed',
          strokeWeight: 6,
          strokeOpacity: 0.94
        });
        googleRouteLine.setMap(googleMap);
        const bounds = new window.google.maps.LatLngBounds();
        routeCoordinates.forEach(([latitude, longitude]) => bounds.extend({ lat: latitude, lng: longitude }));
        googleMap.fitBounds(bounds, 40);
      }

      const walkingMinutes = Math.max(1, Math.ceil(route.distanceMeters / 1.4 / 60));
      showRouteStatus(`Jalur jalan kaki · ${formatDistance(route.distanceMeters)} · sekitar ${walkingMinutes} menit (1,4 m/detik).`);
    }

    async function updateNearestNodeStatus(point, requestId) {
      const message = $('#location-message');
      const targetCampusCenter = state.selectedRoom ? campusCenterForRoom(state.selectedRoom) : null;
      const campusDistance = distanceToRouteCampus(point);
      outsideCampus = campusDistance > CAMPUS_ORIGIN_LIMIT_METERS;
      $('#simulate-campus-location').hidden = !outsideCampus;

      const locationSummary = outsideCampus
        ? `Lokasi di luar area kampus (${formatDistance(campusDistance)} dari ${targetCampusCenter ? 'kampus tujuan' : 'kampus terdekat'}). Rute akan memakai layanan peta umum.`
        : `Lokasi awal GPS aktif (${formatDistance(campusDistance)} dari ${targetCampusCenter ? 'kampus tujuan' : 'kampus terdekat'}).`;
      message.hidden = false;
      message.classList.toggle('success-note', !outsideCampus);
      message.classList.remove('form-error');
      message.textContent = `${locationSummary} Mencari titik navigasi terdekat…`;

      if (outsideCampus) {
        message.textContent = `${locationSummary} Titik awal tidak ditautkan ke graf kampus.`;
        return;
      }

      try {
        const [routing, graph] = await Promise.all([
          import(window.CAMPUSNAV.navigationRoutingUrl),
          loadNavigationGraph()
        ]);
        if (requestId !== locationRequestId) return;
        const nearest = routing.findNearestNode(graph.nodes, point);
        if (!nearest) {
          message.textContent = `${locationSummary} Data titik navigasi kampus belum tersedia.`;
          return;
        }
        message.textContent = `${locationSummary} Titik navigasi terdekat: ${nearest.node.nama_node} (${formatDistance(nearest.distanceMeters)}).`;
      } catch (error) {
        if (requestId === locationRequestId) {
          message.textContent = `${locationSummary} Titik navigasi tidak dapat dimuat: ${error.message}`;
          message.classList.remove('success-note');
          message.classList.add('form-error');
        }
      }
    }

    function trackUserLocation() {
      if (!navigator.geolocation || locationWatchId !== null) return;

      try {
        locationWatchId = navigator.geolocation.watchPosition(({ coords }) => {
          const previous = state.location;
          const point = { latitude: coords.latitude, longitude: coords.longitude };
          simulatedCampusLocation = false;
          showUserMarker(point, false);

          const requestId = ++locationRequestId;
          updateNearestNodeStatus(point, requestId);
          if (
            state.routeEnabled && state.selectedRoom && previous
            && distanceMeters(previous, point) >= 15
          ) {
            updateRoute();
          }
        }, (error) => {
          if (locationWatchId !== null) {
            navigator.geolocation.clearWatch(locationWatchId);
            locationWatchId = null;
          }
          const message = $('#location-message');
          message.textContent = `Pembaruan GPS gagal: ${geolocationErrorMessage(error)}`;
          message.classList.remove('success-note');
          message.classList.add('form-error');
        }, { enableHighAccuracy: true, timeout: 20000, maximumAge: 5000 });
      } catch (error) {
        locationWatchId = null;
        const message = $('#location-message');
        message.textContent = `Pelacakan GPS tidak dapat dimulai: ${error.message}`;
        message.classList.remove('success-note');
        message.classList.add('form-error');
      }
    }

    function updateRoute() {
      const requestId = ++routeRequestId;
      if (routeLine) {
        map.removeLayer(routeLine);
        routeLine = null;
      }
      googleRouteLine?.setMap(null);
      googleRouteLine = null;
      googleDirectionsRenderer?.set('directions', null);
      if (!state.routeEnabled || !state.location || !state.selectedRoom) {
        $('#route-controls').hidden = true;
        showRouteStatus('');
        return;
      }
      $('#route-controls').hidden = false;
      outsideCampus = distanceToRouteCampus(state.location) > CAMPUS_ORIGIN_LIMIT_METERS;
      $('#simulate-campus-location').hidden = !outsideCampus;
      showRouteStatus(routeMode === 'WALKING' ? 'Menghitung jalur jalan kaki…' : 'Menghitung jalur jalan nyata…');

      if (routeMode === 'WALKING') {
        if (outsideCampus) {
          drawDirectionsFallback(requestId, 'Lokasi berada di luar graf kampus;');
          return;
        }
        drawNavigationGraphRoute(requestId).catch((error) => {
          if (requestId !== routeRequestId) return;
          const reason = error.message.includes('belum tersedia')
            ? 'Graf jalur pejalan kaki belum diisi;'
            : error.message.includes('Tidak ada jalur')
              ? 'Graf jalur pejalan kaki tidak tersambung;'
              : `Graf jalur pejalan kaki gagal dimuat (${error.message});`;
          drawDirectionsFallback(requestId, reason);
        });
        return;
      }

      if (googleActive && googleDirectionsService && window.google?.maps) {
        googleDirectionsService.route({
          origin: { lat: state.location.latitude, lng: state.location.longitude },
          destination: {
            lat: Number(state.selectedRoom.latitude),
            lng: Number(state.selectedRoom.longitude)
          },
          travelMode: window.google.maps.TravelMode[routeMode]
        }, (result, status) => {
          if (requestId !== routeRequestId) return;
          if (status === 'OK' && result?.routes?.[0]?.legs?.length) {
            googleDirectionsRenderer.setDirections(result);
            const leg = result.routes[0].legs[0];
            showRouteStatus(`${routeMode === 'WALKING' ? 'Jalan kaki' : 'Berkendara'} · ${leg.distance.text} · sekitar ${leg.duration.text}.`);
            return;
          }
          drawOsrmRoute(requestId, 'Google Directions gagal;')
            .catch((error) => {
              if (requestId === routeRequestId) showRouteStatus(`Rute tidak tersedia: ${error.message}`, true);
            });
        });
        return;
      }

      drawOsrmRoute(requestId).catch((error) => {
        if (requestId === routeRequestId) showRouteStatus(`Rute tidak tersedia: ${error.message}`, true);
      });
    }

    function selectBuilding(building) {
      state.selectedBuilding = building;
      state.selectedRoom = null;
      state.routeEnabled = false;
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

    async function selectRoom(room, selectedSchedule = null) {
      state.selectedRoom = room;
      state.selectedSchedule = selectedSchedule;
      state.selectedBuilding = null;
      state.routeEnabled = false;
      $('#building-card').hidden = true;
      $('#search-results').hidden = true;
      $('#room-search').value = '';
      $('#clear-search').hidden = true;
      const selectedCampus = String(room.kode_ruangan).startsWith('KAMPUS-B-') ? 'kampus-b' : 'main';
      $('#campus-focus').value = selectedCampus;
      setMapFocus({
        lat: Number(room.latitude),
        lng: Number(room.longitude)
      });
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
                    <div class="schedule-row${Number(state.selectedSchedule?.schedule_id) === Number(schedule.id) ? ' selected-schedule' : ''}">
                      <span><b>${escapeHtml(schedule.nama_mk)}</b><small>${escapeHtml(schedule.kode_mk)} · ${schedule.nama_dosen ? `${escapeHtml(schedule.nama_dosen)} · ` : ''}${escapeHtml(schedule.hari)}</small></span>
                      <time>${escapeHtml(String(schedule.jam_mulai).slice(0, 5))}–${escapeHtml(String(schedule.jam_selesai).slice(0, 5))}</time>
                    </div>`).join('')}</div>`
                : '<p class="muted">Belum ada jadwal terdaftar.</p>'}
            </div>
            <button class="primary-button detail-route" data-action="navigate-room">Arahkan ke ruangan</button>
          </div>`;
        detail.querySelector('[data-action="navigate-room"]').addEventListener('click', () => {
          state.routeEnabled = true;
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
        const firstRoom = state.rooms.find((room) => Number(room.building_id) === Number(building.id));
        L.marker([Number(building.latitude), Number(building.longitude)], { icon: buildingIcon })
          .bindTooltip(escapeHtml(building.nama_gedung))
          .bindPopup(`
            <div class="map-popup">
              <strong>${escapeHtml(building.nama_gedung)}</strong>
              <small>${escapeHtml(building.kode_gedung)}</small>
              ${building.deskripsi ? `<p>${escapeHtml(building.deskripsi)}</p>` : ''}
              <button type="button" class="text-button" data-popup-action="building-details">Lihat detail gedung</button>
              ${firstRoom ? '<button type="button" class="primary-button" data-popup-action="building-room">Lihat ruangan</button>' : ''}
            </div>`)
          .on('click', () => selectBuilding(building))
          .on('popupopen', (event) => {
            const popup = event.popup.getElement();
            popup?.querySelector('[data-popup-action="building-details"]')
              ?.addEventListener('click', () => selectBuilding(building));
            popup?.querySelector('[data-popup-action="building-room"]')
              ?.addEventListener('click', () => selectRoom(firstRoom));
          })
          .addTo(buildingLayer);
      });
      renderGoogleOverlays();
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
          .bindPopup(`
            <div class="map-popup">
              <strong>${escapeHtml(room.nama_ruangan)}</strong>
              <small>${escapeHtml(room.kode_ruangan)} · Lantai ${escapeHtml(room.lantai)}</small>
              <p>${escapeHtml(room.nama_gedung)}${room.nama_kategori ? ` · ${escapeHtml(room.nama_kategori)}` : ''}</p>
              ${room.deskripsi ? `<p>${escapeHtml(room.deskripsi)}</p>` : ''}
              <button type="button" class="text-button" data-popup-action="room-details">Lihat detail</button>
              <button type="button" class="primary-button" data-popup-action="room-route">Rute ke ruangan</button>
            </div>`)
          .on('click', () => selectRoom(room))
          .on('popupopen', (event) => {
            const popup = event.popup.getElement();
            popup?.querySelector('[data-popup-action="room-details"]')
              ?.addEventListener('click', () => selectRoom(room));
            popup?.querySelector('[data-popup-action="room-route"]')
              ?.addEventListener('click', () => {
                selectRoom(room);
                state.routeEnabled = true;
                if (!state.location) locateUser(room);
                else updateRoute();
              });
          })
          .addTo(roomLayer);
      });
      renderDirectory();
      renderGoogleOverlays();
    }

    function loadFilters() {
      const category = $('#category-filter');
      const usedCategoryIds = new Set(state.rooms.map((room) => Number(room.category_id)));
      category.innerHTML = '<option value="">Semua fasilitas</option>' + state.categories
        .filter((item) => usedCategoryIds.has(Number(item.id)))
        .map((item) => `<option value="${Number(item.id)}">${escapeHtml(item.nama_kategori)}</option>`)
        .join('');
      const floors = [...new Set(state.rooms.map((room) => Number(room.lantai)))].sort((a, b) => a - b);
      $('#floor-filter').innerHTML = '<option value="">Semua</option>' + floors
        .map((floor) => `<option value="${floor}">Lantai ${floor}</option>`).join('');
    }

    function fallbackToLeaflet(message) {
      googleActive = false;
      googleDirectionsRenderer?.setMap(null);
      googleDirectionsRenderer = null;
      googleDirectionsService = null;
      clearGoogleOverlays();
      googleUserMarker?.setMap(null);
      googleUserMarker = null;
      googleMap = null;
      $('#google-campus-map').hidden = true;
      $('#leaflet-campus-map').hidden = false;
      map.invalidateSize();
      setMapType(currentMapType);
      showProviderStatus(message || 'OpenStreetMap aktif; Google Maps tidak tersedia.');
      if (state.location) map.flyTo([state.location.latitude, state.location.longitude], 17);
      updateRoute();
    }

    function activateGoogleMaps() {
      const google = window.google.maps;
      const focusedCampus = $('#campus-focus').value === 'kampus-b'
        ? { lat: CAMPUS_B_CENTER[0], lng: CAMPUS_B_CENTER[1] }
        : { lat: DEFAULT_CENTER[0], lng: DEFAULT_CENTER[1] };
      $('#google-campus-map').hidden = false;
      googleMap = new google.Map($('#google-campus-map'), {
        center: focusedCampus,
        zoom: 17,
        mapTypeId: currentMapType,
        mapTypeControl: false,
        streetViewControl: false,
        fullscreenControl: true
      });
      googleDirectionsService = new google.DirectionsService();
      googleDirectionsRenderer = new google.DirectionsRenderer({
        map: googleMap,
        preserveViewport: false
      });
      googleActive = true;
      $('#leaflet-campus-map').hidden = true;
      google.event.trigger(googleMap, 'resize');
      renderGoogleOverlays();
      if (state.location) showUserMarker(state.location);
      showProviderStatus('Google Maps aktif.');
      updateRoute();
    }

    window.CAMPUSNAV.onGoogleMapsAuthFailure = () => {
      fallbackToLeaflet('Google Maps menolak key/referrer; beralih ke peta terbuka.');
    };

    function simulateCampusLocation() {
      outsideCampus = false;
      simulatedCampusLocation = true;
      $('#simulate-campus-location').hidden = true;
      const selectedCampusCenter = campusCenterForRoom(state.selectedRoom);
      const point = { latitude: selectedCampusCenter[0], longitude: selectedCampusCenter[1] };
      showUserMarker(point);
      $('#campus-focus').value = selectedCampusCenter === CAMPUS_B_CENTER ? 'kampus-b' : 'main';
      setMapFocus({ lat: point.latitude, lng: point.longitude });
      const message = $('#location-message');
      message.hidden = false;
      message.classList.add('success-note');
      message.textContent = `Titik awal disimulasikan di pusat ${selectedCampusCenter === CAMPUS_B_CENTER ? 'Kampus B' : 'Kampus Terpadu'} UBB.`;

      if (state.selectedRoom) {
        state.routeEnabled = true;
        updateRoute();
        return;
      }

      api(`/navigation/nearest?lat=${point.latitude}&lng=${point.longitude}`)
        .then(async (nearest) => {
          await selectRoom(nearest);
          state.routeEnabled = true;
          updateRoute();
          message.textContent = `Titik awal simulasi UBB · tujuan terdekat ${formatDistance(nearest.distance_meters)}.`;
        })
        .catch((error) => {
          message.classList.remove('success-note');
          message.textContent = error.message;
        });
    }

    function locateUser(targetRoom = null, findNearestRoom = true) {
      const message = $('#location-message');
      message.hidden = false;
      message.textContent = '';
      message.classList.remove('success-note');
      message.classList.remove('form-error');
      if (!navigator.geolocation) {
        message.textContent = 'Browser ini tidak mendukung geolokasi.';
        return;
      }
      state.routeEnabled = false;
      updateRoute();
      navigator.geolocation.getCurrentPosition(async ({ coords }) => {
        const point = { latitude: coords.latitude, longitude: coords.longitude };
        simulatedCampusLocation = false;
        showUserMarker(point);
        const requestId = ++locationRequestId;
        await updateNearestNodeStatus(point, requestId);
        trackUserLocation();

        if (targetRoom) {
          state.routeEnabled = true;
          updateRoute();
          return;
        }
        if (!findNearestRoom) {
          if (state.selectedRoom) {
            state.routeEnabled = true;
            updateRoute();
          }
          return;
        }

        message.textContent += ' Menghitung ruangan terdekat…';
        try {
          const nearest = await api(`/navigation/nearest?lat=${point.latitude}&lng=${point.longitude}`);
          await selectRoom(nearest);
          state.routeEnabled = true;
          updateRoute();
          message.textContent = `Tujuan terdekat berjarak ${formatDistance(nearest.distance_meters)} dari lokasi Anda.`;
        } catch (error) {
          message.textContent = error.message;
          message.classList.remove('success-note');
        }
      }, (error) => {
        message.textContent = geolocationErrorMessage(error);
        message.classList.remove('success-note');
        message.classList.add('form-error');
      }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 30000 });
    }

    $('#category-filter').addEventListener('change', renderRooms);
    $('#floor-filter').addEventListener('change', renderRooms);
    $('#location-button').addEventListener('click', () => locateUser());
    $('#map-locate').addEventListener('click', () => locateUser(state.selectedRoom, false));
    $('#route-origin-location').addEventListener('click', () => locateUser(state.selectedRoom, false));
    $('#simulate-campus-location').addEventListener('click', simulateCampusLocation);
    $('#map-type-switcher').addEventListener('change', (event) => setMapType(event.target.value));
    $('#campus-focus').addEventListener('change', (event) => {
      const center = event.target.value === 'kampus-b' ? CAMPUS_B_CENTER : DEFAULT_CENTER;
      setMapFocus({ lat: center[0], lng: center[1] });
    });
    $('#route-mode').addEventListener('change', (event) => {
      routeMode = event.target.value;
      updateRoute();
    });
    $('#clear-route').addEventListener('click', () => {
      state.routeEnabled = false;
      updateRoute();
    });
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
            ? results.map((result, index) => {
              const isSchedule = Number(result.schedule_id) > 0;
              const title = isSchedule ? result.nama_mk : result.nama_ruangan;
              const subtitle = isSchedule
                ? `${result.kode_mk} · ${result.nama_dosen || 'Dosen belum diisi'} · ${result.hari} ${String(result.jam_mulai).slice(0, 5)}–${String(result.jam_selesai).slice(0, 5)} · ${result.nama_ruangan} · ${result.nama_gedung}`
                : `${result.kode_ruangan} · ${result.nama_gedung} · Lt. ${result.lantai}`;
              return `
              <button type="button" data-result-index="${index}">
                <span class="result-symbol">${isSchedule ? '◷' : '⌖'}</span>
                <span><b>${escapeHtml(title)}</b><small>${escapeHtml(subtitle)}</small></span>
                <span class="result-arrow">↗</span>
              </button>`;
            }).join('')
            : '<div class="empty-results">Tidak ada hasil yang cocok.</div>';
          list.hidden = false;
          list.querySelectorAll('[data-result-index]').forEach((button) => {
            button.addEventListener('click', () => {
              const result = results[Number(button.dataset.resultIndex)];
              if (!result) return;
              const schedule = Number(result.schedule_id) > 0 ? result : null;
              selectRoom(result, schedule);
              if (schedule) {
                state.routeEnabled = true;
                if (!state.location) locateUser(result, false);
                else updateRoute();
              }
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

    const googleMapsApiKey = String(window.CAMPUSNAV.googleMapsApiKey || '').trim();
    if (googleMapsApiKey) {
      showProviderStatus('Memuat Google Maps…');
      loadGoogleMapsApi(googleMapsApiKey)
        .then(activateGoogleMaps)
        .catch((error) => fallbackToLeaflet(`Google Maps gagal dimuat (${error.message}); peta terbuka aktif.`));
    } else {
      showProviderStatus('Google Maps belum dikonfigurasi; OpenStreetMap aktif.');
    }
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
        window.location.href = normalizeRole(result.user.role) === 'user'
          ? `${baseUrl}?page=dashboard`
          : `${baseUrl}?page=admin`;
      } catch (error) {
        setMessage('#login-error', error.message, true);
      } finally {
        button.disabled = false;
        button.innerHTML = 'Masuk <span>→</span>';
      }
    });
  }

  function initRegister() {
    $('#register-form').addEventListener('submit', async (event) => {
      event.preventDefault();
      const form = new FormData(event.currentTarget);
      const password = form.get('password');
      if (password !== form.get('password_confirmation')) {
        setMessage('#register-error', 'Konfirmasi password tidak sama.', true);
        return;
      }

      const button = event.currentTarget.querySelector('button[type="submit"]');
      button.disabled = true;
      setMessage('#register-error', '');
      try {
        const result = await api('/auth/register', {
          method: 'POST',
          body: {
            username: form.get('username'),
            email: form.get('email'),
            nama_lengkap: form.get('nama_lengkap'),
            password
          }
        });
        localStorage.setItem('campusnav-token', result.token);
        localStorage.setItem('campusnav-user', JSON.stringify(result.user));
        window.location.href = `${baseUrl}?page=dashboard`;
      } catch (error) {
        setMessage('#register-error', error.message, true);
      } finally {
        button.disabled = false;
      }
    });
  }

  async function initUserDashboard() {
    const token = localStorage.getItem('campusnav-token');
    if (!token) {
      window.location.replace(`${baseUrl}?page=admin/login`);
      return;
    }

    let user;
    try {
      ({ user } = await api('/auth/me'));
    } catch {
      localStorage.removeItem('campusnav-token');
      localStorage.removeItem('campusnav-user');
      window.location.replace(`${baseUrl}?page=admin/login`);
      return;
    }

    const role = normalizeRole(user?.role);
    if (ADMIN_ROLES.includes(role)) {
      window.location.replace(`${baseUrl}?page=admin`);
      return;
    }
    if (role !== 'user') {
      localStorage.removeItem('campusnav-token');
      localStorage.removeItem('campusnav-user');
      window.location.replace(`${baseUrl}?page=admin/login`);
      return;
    }

    setText('#dashboard-name', user.nama_lengkap || user.username || 'Pengguna');
    setText('#dashboard-avatar', (user.nama_lengkap || user.username || 'U').slice(0, 1).toUpperCase());
    setText('#dashboard-username', user.username || '—');
    setText('#dashboard-email', user.email || '—');
    $('#user-dashboard-logout').addEventListener('click', () => {
      localStorage.removeItem('campusnav-token');
      localStorage.removeItem('campusnav-user');
      window.location.replace(`${baseUrl}?page=admin/login`);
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

    state.user.role = normalizeRole(state.user.role);
    if (state.user.role === 'user') {
      window.location.replace(`${baseUrl}?page=dashboard`);
      return;
    }

    const allowed = Object.entries(RESOURCES)
      .filter(([, config]) => config.roles.includes(state.user.role));
    if (!allowed.length) {
      setMessage('#admin-message', 'Akun ini tidak memiliki akses ke modul administrasi.', true);
      return;
    }
    state.activeResource = allowed.some(([key]) => key === 'rooms')
      ? 'rooms'
      : allowed[0][0];
    setText('#admin-name', state.user.nama_lengkap || state.user.username);
    setText('#admin-avatar', (state.user.nama_lengkap || 'A').slice(0, 1));
    setText('#admin-role', ROLE_LABELS[state.user.role] || state.user.role.replace('_', ' '));

    $('#admin-nav').innerHTML = allowed.map(([key, config]) => `
      <button type="button" data-resource="${key}"><span class="nav-glyph">${({
        users: '♙', buildings: '⌂', rooms: '▦', categories: '◈', schedules: '◷',
        nodes: '⌖', edges: '↔'
      })[key]}</span>${escapeHtml(config.title)}</button>`).join('');
    $('#admin-nav').addEventListener('click', (event) => {
      const button = event.target.closest('[data-resource]');
      if (!button) return;
      state.activeResource = button.dataset.resource;
      state.editingId = null;
      state.search = '';
      $('#room-table-search').value = '';
      setMessage('#admin-message', '');
      renderAdmin();
    });
    $('#logout-button').addEventListener('click', () => {
      localStorage.removeItem('campusnav-token');
      localStorage.removeItem('campusnav-user');
      window.location.href = `${baseUrl}?page=admin/login`;
    });
    $('#refresh-button').addEventListener('click', () => {
      setMessage('#admin-message', '');
      refreshDashboard();
    });
    $('#cancel-edit').addEventListener('click', () => {
      state.editingId = null;
      renderAdmin();
    });
    $('#crud-form').addEventListener('submit', saveAdminRow);
    $('#table-body').addEventListener('click', handleTableAction);
    $('#room-table-search').addEventListener('input', (event) => {
      state.search = event.target.value.trim().toLowerCase();
      renderTable();
    });
    $('#room-building-filter').addEventListener('change', (event) => {
      state.buildingFilter = event.target.value;
      renderTable();
    });
    $('#room-category-filter').addEventListener('change', (event) => {
      state.categoryFilter = event.target.value;
      renderTable();
    });
    $('#reset-room-filters').addEventListener('click', () => {
      state.search = '';
      state.buildingFilter = '';
      state.categoryFilter = '';
      $('#room-table-search').value = '';
      $('#room-building-filter').value = '';
      $('#room-category-filter').value = '';
      renderTable();
    });
    $('#cancel-delete').addEventListener('click', () => $('#delete-confirmation').close());
    $('#delete-confirmation').addEventListener('close', () => { state.pendingDelete = null; });
    $('#confirm-delete').addEventListener('click', deletePendingRow);
    await refreshDashboard();
    renderAdmin(false);
  }

  function renderAdmin(shouldRefresh = true) {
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
    $('#room-table-filters').hidden = resourceName !== 'rooms';
    renderRoomFilters();
    renderStats();
    renderTable();
    renderForm();
    return shouldRefresh ? refreshDashboard() : undefined;
  }

  function renderTable() {
    const config = RESOURCES[state.activeResource];
    const rows = state.activeResource === 'rooms'
      ? state.rows.filter((row) => {
        const building = state.lookups.buildings.find((item) => Number(item.id) === Number(row.building_id));
        const category = state.lookups.categories.find((item) => Number(item.id) === Number(row.category_id));
        const searchable = [
          row.nama_ruangan,
          row.kode_ruangan,
          building?.nama_gedung,
          category?.nama_kategori
        ].join(' ').toLowerCase();
        return (!state.search || searchable.includes(state.search))
          && (!state.buildingFilter || String(row.building_id) === state.buildingFilter)
          && (!state.categoryFilter || String(row.category_id) === state.categoryFilter);
      })
      : state.rows;
    setText('#row-count', String(rows.length));
    setText('#table-foot', `Menampilkan ${rows.length} dari ${state.rows.length} data`);
    if (!rows.length) {
      const emptyMessage = state.rows.length && state.activeResource === 'rooms'
        ? 'Tidak ada ruangan yang cocok dengan pencarian atau filter.'
        : `Belum ada data ${escapeHtml(config.title.toLowerCase())}.`;
      $('#table-body').innerHTML = `<tr><td class="empty-table" colspan="${config.columns.length + 1}">${emptyMessage}</td></tr>`;
      return;
    }
    $('#table-body').innerHTML = rows.map((row) => `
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
    if (field === 'from_node_id' || field === 'to_node_id') {
      const node = state.lookups.nodes.find((item) => Number(item.id) === Number(row[field]));
      return node ? node.nama_node : `#${row[field]}`;
    }
    if (field === 'is_bidirectional') return Number(row[field]) === 1 ? 'Dua arah' : 'Satu arah';
    if (field === 'role') return ROLE_LABELS[row[field]] || row[field];
    if (field === 'is_active') return Number(row[field]) === 1 ? 'Aktif' : 'Nonaktif';
    if (field === 'latitude' || field === 'longitude') return Number(row[field]).toFixed(5);
    return row[field] ?? '—';
  }

  function renderRoomFilters() {
    const buildingSelect = $('#room-building-filter');
    const categorySelect = $('#room-category-filter');
    buildingSelect.innerHTML = '<option value="">Semua gedung</option>' + state.lookups.buildings
      .map((item) => `<option value="${Number(item.id)}">${escapeHtml(item.nama_gedung)}</option>`).join('');
    categorySelect.innerHTML = '<option value="">Semua kategori</option>' + state.lookups.categories
      .map((item) => `<option value="${Number(item.id)}">${escapeHtml(item.nama_kategori)}</option>`).join('');
    buildingSelect.value = state.buildingFilter;
    categorySelect.value = state.categoryFilter;
    if (buildingSelect.value !== state.buildingFilter) state.buildingFilter = '';
    if (categorySelect.value !== state.categoryFilter) state.categoryFilter = '';
  }

  function renderStats() {
    const hasStatsAccess = ['super_admin', 'admin_sarpras'].includes(state.user?.role);
    $('#admin-stats').hidden = !hasStatsAccess;
    if (!hasStatsAccess) return;
    setText('#stat-buildings', state.stats ? Number(state.stats.total_buildings).toLocaleString('id-ID') : '—');
    setText('#stat-rooms', state.stats ? Number(state.stats.total_rooms).toLocaleString('id-ID') : '—');
    setText('#stat-route-points', state.stats ? Number(state.stats.total_route_points).toLocaleString('id-ID') : '—');
  }

  function renderForm(row = null) {
    const config = RESOURCES[state.activeResource];
    const form = $('#crud-form');
    const values = {};
    for (const [field] of config.fields) {
      const value = row?.[field];
      values[field] = value == null
        ? (field === 'lantai' ? 1 : field === 'is_active' ? '1' : field === 'role' ? 'user' : '')
        : String(value).slice(0, field.startsWith('jam_') ? 5 : undefined);
    }

    form.innerHTML = config.fields.map(([field, label, type, required]) => {
      const full = type === 'textarea' ? ' field-full' : '';
      const passwordRequired = field === 'password' && !state.editingId;
      const requiredMark = required || passwordRequired ? '<i> *</i>' : '';
      if (type === 'textarea') {
        return `<label class="form-field${full}"><span>${escapeHtml(label)}${requiredMark}</span>
          <textarea name="${field}" rows="3" ${required ? 'required' : ''}>${escapeHtml(values[field])}</textarea></label>`;
      }
      if (['building', 'category', 'room', 'node', 'day', 'role', 'account-status', 'direction'].includes(type)) {
        let options = [];
        if (type === 'building') options = state.lookups.buildings.map((item) => [item.id, item.nama_gedung]);
        if (type === 'category') options = state.lookups.categories.map((item) => [item.id, item.nama_kategori]);
        if (type === 'room') options = state.lookups.rooms.map((item) => [item.id, `${item.kode_ruangan} · ${item.nama_ruangan}`]);
        if (type === 'node') options = state.lookups.nodes.map((item) => [item.id, item.nama_node]);
        if (type === 'day') options = DAYS.map((day) => [day, day]);
        if (type === 'direction') options = [['1', 'Dua arah'], ['0', 'Satu arah']];
        if (type === 'role') {
          const roles = state.user.role === 'super_admin'
            ? ['user', 'operator', 'admin_sarpras', 'super_admin']
            : ['user', 'operator'];
          options = roles.map((role) => [role, ROLE_LABELS[role]]);
        }
        if (type === 'account-status') options = [['1', 'Aktif'], ['0', 'Nonaktif']];
        const prompt = type === 'day'
          ? 'Pilih hari'
          : type === 'direction'
            ? 'Pilih arah'
            : type === 'building' && !required
              ? 'Tanpa gedung'
              : `Pilih ${label.toLowerCase()}`;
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
          : type === 'number' && field === 'distance_meters'
            ? 'min="0.01" step="any"'
          : type === 'number' && field === 'lantai'
            ? 'step="1"'
            : '';
      const passwordHint = field === 'password' && state.editingId
        ? '<small class="login-note">Kosongkan jika tidak ingin mengganti password.</small>'
        : '';
      return `<label class="form-field"><span>${escapeHtml(label)}${requiredMark}</span>
        <input name="${field}" type="${type}" value="${type === 'password' ? '' : escapeHtml(values[field])}" ${minMax} ${required || passwordRequired ? 'required' : ''} ${type === 'password' ? 'minlength="12" autocomplete="new-password"' : ''}></label>${passwordHint}`;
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

  async function refreshDashboard() {
    const selectedResource = state.activeResource;
    const hasStatsAccess = ['super_admin', 'admin_sarpras'].includes(state.user?.role);
    const refreshButton = $('#refresh-button');
    refreshButton.disabled = true;
    try {
      const rows = await api(`/admin/${selectedResource}`);
      if (selectedResource !== state.activeResource) return false;
      state.rows = rows;

      const warnings = [];
      try {
        const [mapData, categories] = await Promise.all([
          api('/map'),
          api('/categories')
        ]);
        if (selectedResource !== state.activeResource) return false;
        state.lookups.buildings = mapData.buildings || [];
        state.lookups.rooms = mapData.rooms || [];
        state.lookups.categories = categories || [];
      } catch (error) {
        warnings.push(`Data gedung/kategori tidak dapat dimuat: ${error.message}`);
      }

      state.stats = null;
      state.lookups.nodes = [];
      if (hasStatsAccess) {
        try {
          state.stats = await api('/admin/stats');
          if (selectedResource !== state.activeResource) return false;
          warnings.push(...(state.stats.warnings || []));
        } catch (error) {
          warnings.push(`Statistik tidak dapat dimuat: ${error.message}`);
        }
        try {
          state.lookups.nodes = await api('/admin/nodes') || [];
          if (selectedResource !== state.activeResource) return false;
        } catch (error) {
          warnings.push(`Titik navigasi tidak dapat dimuat: ${error.message}`);
        }
      }

      renderRoomFilters();
      renderStats();
      renderTable();
      setMessage('#admin-message', warnings.join(' '), warnings.length > 0);
      return true;
    } catch (error) {
      setMessage('#admin-message', error.message, true);
      return false;
    } finally {
      refreshButton.disabled = false;
    }
  }

  async function saveAdminRow(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const button = form.querySelector('button[type="submit"]');
    button.disabled = true;
    const data = Object.fromEntries(new FormData(form).entries());
    for (const field of [
      'latitude', 'longitude', 'building_id', 'category_id', 'room_id', 'lantai',
      'from_node_id', 'to_node_id', 'distance_meters', 'is_active', 'is_bidirectional'
    ]) {
      if (data[field] !== undefined && data[field] !== '') data[field] = Number(data[field]);
    }
    try {
      await api(`/admin/${state.activeResource}${state.editingId ? `/${state.editingId}` : ''}`, {
        method: state.editingId ? 'PUT' : 'POST',
        body: data
      });
      setMessage('#admin-message', state.editingId ? 'Perubahan berhasil disimpan.' : 'Data baru berhasil ditambahkan.');
      state.editingId = null;
      const refreshed = await refreshDashboard();
      renderAdmin(false);
      if (refreshed) setMessage('#admin-message', 'Data berhasil disimpan.');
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
      setMessage('#admin-message', '');
      $('#crud-form-card')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      $('#form-title').textContent = `Ubah ${RESOURCES[state.activeResource].title.toLowerCase()}`;
      $('#form-eyebrow').textContent = 'PERBARUI DATA';
      $('#cancel-edit').hidden = false;
      return;
    }
    const label = row.nama_ruangan || row.nama_node || row.nama_gedung || row.nama_kategori || row.nama_mk || row.username || row.kode_gedung || row.kode_ruangan;
    state.pendingDelete = row;
    setText('#delete-record-name', label || `#${row.id}`);
    $('#delete-confirmation').showModal();
  }

  async function deletePendingRow() {
    const row = state.pendingDelete;
    if (!row) return;
    const button = $('#confirm-delete');
    button.disabled = true;
    try {
      await api(`/admin/${state.activeResource}/${row.id}`, { method: 'DELETE' });
      $('#delete-confirmation').close();
      if (Number(state.editingId) === Number(row.id)) state.editingId = null;
      const refreshed = await refreshDashboard();
      renderAdmin(false);
      if (refreshed) setMessage('#admin-message', 'Data berhasil dihapus.');
    } catch (error) {
      $('#delete-confirmation').close();
      setMessage('#admin-message', error.message, true);
    } finally {
      button.disabled = false;
    }
  }

  if (page === 'map') initPublicMap();
  if (page === 'admin/login') initLogin();
  if (page === 'register') initRegister();
  if (page === 'dashboard') initUserDashboard();
  if (page === 'admin') initAdmin();
})();
