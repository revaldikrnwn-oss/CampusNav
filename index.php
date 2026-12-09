<?php
declare(strict_types=1);

require_once __DIR__ . '/config/database.php';

$page = (string) ($_GET['page'] ?? 'map');
$googleMapsApiKey = (string) (campusnav_config()['VITE_GOOGLE_MAPS_API_KEY'] ?? '');
$basePath = rtrim(str_replace('\\', '/', dirname((string) ($_SERVER['SCRIPT_NAME'] ?? '/index.php'))), '/');
if ($basePath === '.' || $basePath === '/') {
    $basePath = '';
}
$siteBase = $basePath . '/';
$stylesUrl = $siteBase . 'frontend/src/styles.css?v=' . filemtime(__DIR__ . '/frontend/src/styles.css');
$scriptUrl = $siteBase . 'frontend/assets/campusnav.js?v=' . filemtime(__DIR__ . '/frontend/assets/campusnav.js');
$pageTitle = 'CampusNav — Navigasi Kampus';

function campusnav_escape(string $value): string
{
    return htmlspecialchars($value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}
?>
<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="#0f172a">
  <meta name="description" content="Direktori dan navigasi geospatial Universitas Bangka Belitung, berpusat di -2.0709276, 106.0787598.">
  <title><?= campusnav_escape($pageTitle) ?></title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link rel="preconnect" href="https://maps.googleapis.com">
  <link rel="preconnect" href="https://maps.gstatic.com" crossorigin>
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css">
  <link rel="stylesheet" href="<?= campusnav_escape($stylesUrl) ?>">
  <style>
    [hidden] { display: none !important; }
    .map-stage { min-width: 0; }
    .campus-map { width: 100%; height: 100%; min-height: 260px; }
    .map-provider-layer { position: absolute; inset: 0; width: 100%; height: 100%; }
    .leaflet-container { font-family: 'DM Sans', 'Segoe UI', sans-serif; }
    .coordinate-picker .campus-map { height: 148px; min-height: 148px; }
    .admin-notice { margin: 12px 20px 0; }
    .admin-user-label { color: #64748b; font-size: 10px; }
    .detail-photo { display: block; width: 100%; max-height: 160px; object-fit: cover; }
    .map-alert { z-index: 700; }
    .login-card .form-error { margin: 8px 0; }
    .form-field input[type="number"] { width: 100%; }
  </style>
</head>
<body data-page="<?= campusnav_escape($page) ?>">
<?php if ($page === 'admin/login'): ?>
  <main class="login-shell">
    <div class="login-art">
      <div class="login-logo">C<span>•</span></div>
      <span class="eyebrow">CAMPUSNAV · AKUN KAMPUS</span>
      <h1>Kelola ruang,<br><em>hubungkan kampus.</em></h1>
      <p>Kelola informasi gedung, fasilitas, dan jadwal perkuliahan dari satu tempat.</p>
      <div class="login-art-bottom">SISTEM DIREKTORI GEOSPASIAL KAMPUS</div>
    </div>
    <section class="login-form-wrap">
      <a class="back-link" href="<?= campusnav_escape($siteBase) ?>">← Kembali ke peta publik</a>
      <form class="login-card" id="login-form">
        <span class="eyebrow">PORTAL AKUN</span>
        <h2>Selamat datang</h2>
        <p>Masuk sebagai pengguna, operator, atau administrator.</p>
        <label class="form-field"><span>Username</span><input name="username" autocomplete="username" required></label>
        <label class="form-field"><span>Password</span><input name="password" type="password" autocomplete="current-password" required></label>
        <p class="form-error" id="login-error" role="alert" hidden></p>
        <button class="primary-button login-submit" type="submit">Masuk <span>→</span></button>
        <small class="login-note">Belum punya akun? <a href="<?= campusnav_escape($siteBase) ?>?page=register">Daftar akun pengguna</a></small>
      </form>
    </section>
  </main>
<?php elseif ($page === 'register'): ?>
  <main class="login-shell">
    <div class="login-art">
      <div class="login-logo">C<span>•</span></div>
      <span class="eyebrow">CAMPUSNAV · AKUN KAMPUS</span>
      <h1>Jelajahi kampus,<br><em>lebih mudah.</em></h1>
      <p>Buat akun pengguna untuk menyimpan akses ke layanan direktori CampusNav.</p>
      <div class="login-art-bottom">PENDAFTARAN AKUN PENGGUNA</div>
    </div>
    <section class="login-form-wrap">
      <a class="back-link" href="<?= campusnav_escape($siteBase) ?>">← Kembali ke peta publik</a>
      <form class="login-card" id="register-form">
        <span class="eyebrow">AKUN BARU</span>
        <h2>Buat akun pengguna</h2>
        <p>Akun baru hanya mendapat akses pengguna, bukan akses dashboard admin.</p>
        <label class="form-field"><span>Nama lengkap</span><input name="nama_lengkap" maxlength="100" autocomplete="name" required></label>
        <label class="form-field"><span>Username</span><input name="username" minlength="3" maxlength="50" pattern="[A-Za-z0-9._\-]+" autocomplete="username" required></label>
        <label class="form-field"><span>Email</span><input name="email" type="email" maxlength="100" autocomplete="email" required></label>
        <label class="form-field"><span>Password (minimal 12 karakter)</span><input name="password" type="password" minlength="12" autocomplete="new-password" required></label>
        <label class="form-field"><span>Ulangi password</span><input name="password_confirmation" type="password" minlength="12" autocomplete="new-password" required></label>
        <p class="form-error" id="register-error" role="alert" hidden></p>
        <button class="primary-button login-submit" type="submit">Buat akun <span>→</span></button>
        <small class="login-note">Sudah punya akun? <a href="<?= campusnav_escape($siteBase) ?>?page=admin/login">Masuk</a></small>
      </form>
    </section>
  </main>
<?php elseif ($page === 'dashboard'): ?>
  <main class="account-dashboard">
    <header class="account-dashboard-header">
      <a href="<?= campusnav_escape($siteBase) ?>" class="account-brand">
        <span class="brand-mark">C<span>•</span></span><b>CampusNav</b>
      </a>
      <button class="account-logout" id="user-dashboard-logout" type="button">Keluar <span>↗</span></button>
    </header>
    <section class="account-dashboard-main">
      <a class="account-back-link" href="<?= campusnav_escape($siteBase) ?>">← Kembali ke peta publik</a>
      <article class="account-dashboard-card">
        <span class="eyebrow">DASHBOARD AKUN</span>
        <div class="account-avatar" id="dashboard-avatar">U</div>
        <h1>Selamat datang, <span id="dashboard-name">Pengguna</span></h1>
        <p>Kelola sesi akun dan lanjutkan menjelajahi fasilitas kampus.</p>
        <div class="account-info-grid">
          <div><small>USERNAME</small><strong id="dashboard-username">—</strong></div>
          <div><small>EMAIL</small><strong id="dashboard-email">—</strong></div>
          <div><small>JENIS AKUN</small><strong id="dashboard-role">Pengguna</strong></div>
        </div>
        <a class="primary-button account-map-button" href="<?= campusnav_escape($siteBase) ?>">Jelajahi peta <span>→</span></a>
      </article>
    </section>
  </main>
<?php elseif ($page === 'admin'): ?>
  <main class="admin-shell">
    <aside class="admin-sidebar">
      <a href="<?= campusnav_escape($siteBase) ?>" class="admin-brand"><span class="brand-mark">C<span>•</span></span><b>CampusNav</b></a>
      <div class="admin-side-label">WORKSPACE</div>
      <nav class="admin-nav" id="admin-nav" aria-label="Modul administrasi"></nav>
      <div class="admin-sidebar-bottom">
        <div class="profile-chip"><span id="admin-avatar">A</span><div><b id="admin-name">Administrator</b><small id="admin-role"></small></div></div>
        <button class="logout-button" id="logout-button" type="button">↗ <span>Keluar</span></button>
      </div>
    </aside>
    <section class="admin-content">
      <header class="admin-topbar">
        <div><span class="breadcrumb">CampusNav <i>/</i> Admin <i>/</i> <span id="admin-breadcrumb">Ruangan</span></span><h1 id="admin-title">Manajemen ruangan</h1></div>
        <a href="<?= campusnav_escape($siteBase) ?>" class="view-map-link">Lihat peta publik ↗</a>
      </header>
      <div id="admin-message" class="admin-notice" role="status" hidden></div>
      <section class="admin-stats" id="admin-stats" aria-label="Ringkasan statistik" hidden>
        <article class="admin-stat-card"><span>Total Gedung</span><strong id="stat-buildings">—</strong><small>Lokasi terdaftar</small></article>
        <article class="admin-stat-card"><span>Total Ruangan</span><strong id="stat-rooms">—</strong><small>Ruang kampus</small></article>
        <article class="admin-stat-card"><span>Total Titik Rute</span><strong id="stat-route-points">—</strong><small>Node navigasi</small></article>
      </section>
      <div class="admin-workspace">
        <section class="crud-list-card">
          <div class="crud-card-head">
            <div><span class="eyebrow">DATA TERDAFTAR</span><h2><span id="resource-title">Ruangan</span> <span id="row-count">0</span></h2></div>
            <button class="refresh-button" id="refresh-button" type="button">↻ <span>Segarkan</span></button>
          </div>
          <div class="room-filter-panel" id="room-table-filters">
            <div class="room-filter-heading">
              <div class="room-filter-title"><span>FILTER DATA</span><strong>Temukan ruangan</strong></div>
              <button class="clear-room-filters" id="reset-room-filters" type="button">Bersihkan filter</button>
            </div>
            <div class="room-filter-controls">
              <label class="table-search-field"><span>CARI RUANGAN</span><div class="room-search-input"><span aria-hidden="true">⌕</span><input id="room-table-search" type="search" placeholder="Nama, kode, atau gedung"></div></label>
              <label><span>GEDUNG</span><select id="room-building-filter"><option value="">Semua gedung</option></select></label>
              <label><span>KATEGORI</span><select id="room-category-filter"><option value="">Semua kategori</option></select></label>
            </div>
          </div>
          <div class="table-scroll">
            <table>
              <thead id="table-head"></thead>
              <tbody id="table-body"></tbody>
            </table>
          </div>
          <div class="table-foot" id="table-foot">Menampilkan 0 data</div>
        </section>
        <section class="crud-form-card" id="crud-form-card">
          <div class="crud-card-head">
            <div><span class="eyebrow" id="form-eyebrow">INPUT BARU</span><h2 id="form-title">Tambah ruangan</h2></div>
            <button class="cancel-edit" id="cancel-edit" type="button" hidden>Batal</button>
          </div>
          <form id="crud-form" class="crud-form"></form>
        </section>
      </div>
    </section>
  </main>
  <dialog class="confirm-dialog" id="delete-confirmation" aria-labelledby="delete-confirmation-title">
    <div class="confirm-dialog-content">
      <span class="eyebrow">KONFIRMASI</span>
      <h2 id="delete-confirmation-title">Hapus data?</h2>
      <p>Data <strong id="delete-record-name"></strong> akan dihapus. Tindakan ini tidak dapat dibatalkan.</p>
      <div class="confirm-dialog-actions">
        <button class="secondary-button" type="button" id="cancel-delete">Batal</button>
        <button class="delete-confirm-button" type="button" id="confirm-delete">Hapus</button>
      </div>
    </div>
  </dialog>
<?php else: ?>
  <main class="public-shell">
    <aside class="explorer-panel">
      <header class="brand-row">
        <div class="brand-mark">C<span>•</span></div>
        <div><strong>CampusNav</strong><small>UNIVERSITAS BANGKA BELITUNG</small></div>
        <a class="dashboard-link" id="map-dashboard-link" href="<?= campusnav_escape($siteBase) ?>?page=admin/login" aria-label="Masuk akun pengguna atau admin">
          <span aria-hidden="true">▦</span><span id="map-dashboard-label">Masuk</span>
        </a>
      </header>
      <section class="welcome-block">
        <span class="eyebrow">JELAJAHI KAMPUS</span>
        <h1>Temukan ruang.<br><em>Temukan arah.</em></h1>
        <p>Direktori kampus interaktif untuk membantu aktivitas akademikmu.</p>
      </section>
      <div class="search-wrap">
        <span class="search-icon" aria-hidden="true">⌕</span>
        <input id="room-search" type="search" placeholder="Cari ruang, gedung, mata kuliah, dosen, atau hari…" aria-label="Cari ruangan, gedung, mata kuliah, dosen, atau hari kuliah" autocomplete="off">
        <button class="clear-search" id="clear-search" type="button" aria-label="Hapus pencarian" hidden>×</button>
        <div class="search-results" id="search-results" hidden></div>
      </div>
      <div class="filter-heading"><span>JELAJAHI DIREKTORI</span><span id="filtered-count">0 RUANG</span></div>
      <div class="filter-row">
        <label><span>KATEGORI</span><select id="category-filter"><option value="">Semua fasilitas</option></select></label>
        <label><span>LANTAI</span><select id="floor-filter"><option value="">Semua</option></select></label>
      </div>
      <button class="location-button" id="location-button" type="button">
        <span class="location-dot">◎</span><span><b>Lokasi saya</b><small>Temukan tujuan terdekat</small></span><span class="button-chevron">→</span>
      </button>
      <p class="location-note" id="location-message" role="status" hidden></p>
      <button class="text-button simulate-location-button" id="simulate-campus-location" type="button" hidden>Simulasikan di Gerbang / Pusat UBB</button>
      <section class="directory-list">
        <div class="section-title"><span>RUANGAN DI PETA</span><span class="tiny-count" id="directory-count">0</span></div>
        <div id="directory-rooms"></div>
        <p class="muted list-message" id="directory-empty" hidden>Belum ada data ruangan pada filter ini.</p>
      </section>
      <footer class="panel-footer"><span>Direktori &amp; Navigasi Kampus Terpadu Universitas Bangka Belitung (-2.0709276, 106.0787598)</span><span class="online-indicator">PETA AKTIF</span></footer>
    </aside>
    <section class="map-stage" aria-label="Peta interaktif kampus">
      <div class="map-topbar">
        <div class="map-context"><span class="context-pin">⌖</span><span><b>Kampus Terpadu UBB</b><small>Bangka Belitung, Indonesia</small></span></div>
        <div class="map-legend"><span><i class="legend-building"></i> Gedung</span><span><i class="legend-room"></i> Ruangan</span></div>
        <label class="campus-focus-control"><span class="sr-only">Fokus kampus</span>
          <select id="campus-focus" aria-label="Fokus kampus">
            <option value="main">Kampus Terpadu</option>
            <option value="kampus-b">Kampus B Pangkalpinang</option>
          </select>
        </label>
        <button class="map-locate" id="map-locate" type="button" aria-label="Gunakan Lokasi Saya">◎ <span>Gunakan Lokasi Saya</span></button>
      </div>
      <div class="map-alert" id="map-error" role="alert" hidden></div>
      <div id="campus-map" class="campus-map">
        <div id="google-campus-map" class="map-provider-layer" hidden></div>
        <div id="leaflet-campus-map" class="map-provider-layer"></div>
      </div>
      <div class="map-layer-switcher">
        <label><span>Jenis peta</span>
          <select id="map-type-switcher" aria-label="Jenis peta">
            <option value="roadmap">Peta Jalan</option>
            <option value="satellite">Satelit</option>
            <option value="hybrid">Hybrid</option>
          </select>
        </label>
      </div>
      <section class="route-controls" id="route-controls" aria-label="Informasi dan kontrol rute" hidden>
        <label><span>MODE RUTE</span>
          <select id="route-mode">
            <option value="WALKING">Jalan kaki</option>
            <option value="DRIVING">Berkendara</option>
          </select>
        </label>
        <p id="route-summary" role="status"></p>
        <button type="button" class="secondary-button route-origin-button" id="route-origin-location">◎ Gunakan Lokasi Saya</button>
        <button type="button" class="secondary-button" id="clear-route">Hapus rute</button>
      </section>
      <div class="map-caption" id="map-provider-status" role="status"><span class="caption-pulse"></span> OpenStreetMap · Peta fallback aktif</div>
      <section class="building-card" id="building-card" hidden></section>
      <section class="detail-card" id="room-detail" aria-label="Detail ruangan" hidden></section>
    </section>
  </main>
<?php endif; ?>
<script>
  window.CAMPUSNAV = <?= json_encode([
      'baseUrl' => $siteBase,
      'apiUrl' => $siteBase . 'backend/api.php',
      'navigationRoutingUrl' => $siteBase . 'frontend/assets/navigation-routing.js?v=' . filemtime(__DIR__ . '/frontend/assets/navigation-routing.js'),
      'googleMapsApiKey' => $googleMapsApiKey,
  ], JSON_UNESCAPED_SLASHES | JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT) ?>;
</script>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<script src="<?= campusnav_escape($scriptUrl) ?>"></script>
</body>
</html>
