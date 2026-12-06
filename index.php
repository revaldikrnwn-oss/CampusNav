<?php
declare(strict_types=1);

$page = (string) ($_GET['page'] ?? 'map');
$basePath = rtrim(str_replace('\\', '/', dirname((string) ($_SERVER['SCRIPT_NAME'] ?? '/index.php'))), '/');
if ($basePath === '.' || $basePath === '/') {
    $basePath = '';
}
$siteBase = $basePath . '/';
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
  <meta name="description" content="Peta interaktif dan direktori ruang Universitas Bangka Belitung.">
  <title><?= campusnav_escape($pageTitle) ?></title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css">
  <link rel="stylesheet" href="<?= campusnav_escape($siteBase) ?>frontend/src/styles.css">
  <style>
    [hidden] { display: none !important; }
    .map-stage { min-width: 0; }
    .campus-map { width: 100%; height: 100%; min-height: 260px; }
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
      <span class="eyebrow">CAMPUSNAV · ADMINISTRATION</span>
      <h1>Kelola ruang,<br><em>hubungkan kampus.</em></h1>
      <p>Kelola informasi gedung, fasilitas, dan jadwal perkuliahan dari satu tempat.</p>
      <div class="login-art-bottom">SISTEM DIREKTORI GEOSPASIAL KAMPUS</div>
    </div>
    <section class="login-form-wrap">
      <a class="back-link" href="<?= campusnav_escape($siteBase) ?>">← Kembali ke peta publik</a>
      <form class="login-card" id="login-form">
        <span class="eyebrow">PORTAL ADMIN</span>
        <h2>Selamat datang</h2>
        <p>Masuk dengan akun operator atau administrator.</p>
        <label class="form-field"><span>Username</span><input name="username" autocomplete="username" required></label>
        <label class="form-field"><span>Password</span><input name="password" type="password" autocomplete="current-password" required></label>
        <p class="form-error" id="login-error" role="alert" hidden></p>
        <button class="primary-button login-submit" type="submit">Masuk ke dashboard <span>→</span></button>
        <small class="login-note">Akses diberikan sesuai peran akun yang terdaftar.</small>
      </form>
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
      <div class="admin-workspace">
        <section class="crud-list-card">
          <div class="crud-card-head">
            <div><span class="eyebrow">DATA TERDAFTAR</span><h2><span id="resource-title">Ruangan</span> <span id="row-count">0</span></h2></div>
            <button class="refresh-button" id="refresh-button" type="button">↻ <span>Segarkan</span></button>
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
<?php else: ?>
  <main class="public-shell">
    <aside class="explorer-panel">
      <header class="brand-row">
        <div class="brand-mark">C<span>•</span></div>
        <div><strong>CampusNav</strong><small>UNIVERSITAS BANGKA BELITUNG</small></div>
        <a class="admin-link" href="<?= campusnav_escape($siteBase) ?>?page=admin/login" aria-label="Masuk admin">↗</a>
      </header>
      <section class="welcome-block">
        <span class="eyebrow">JELAJAHI KAMPUS</span>
        <h1>Temukan ruang.<br><em>Temukan arah.</em></h1>
        <p>Direktori kampus interaktif untuk membantu aktivitas akademikmu.</p>
      </section>
      <div class="search-wrap">
        <span class="search-icon" aria-hidden="true">⌕</span>
        <input id="room-search" type="search" placeholder="Cari ruang, gedung, atau mata kuliah…" aria-label="Cari ruangan, gedung, atau mata kuliah" autocomplete="off">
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
      <section class="directory-list">
        <div class="section-title"><span>RUANGAN DI PETA</span><span class="tiny-count" id="directory-count">0</span></div>
        <div id="directory-rooms"></div>
        <p class="muted list-message" id="directory-empty" hidden>Belum ada data ruangan pada filter ini.</p>
      </section>
      <footer class="panel-footer"><span>© CampusNav · Data demonstrasi</span><span class="online-indicator">PETA AKTIF</span></footer>
    </aside>
    <section class="map-stage" aria-label="Peta interaktif kampus">
      <div class="map-topbar">
        <div class="map-context"><span class="context-pin">⌖</span><span><b>Kampus Terpadu UBB</b><small>Bangka Belitung, Indonesia</small></span></div>
        <div class="map-legend"><span><i class="legend-building"></i> Gedung</span><span><i class="legend-room"></i> Ruangan</span></div>
        <button class="map-locate" id="map-locate" type="button">◎ <span>Lokasi saya</span></button>
      </div>
      <div class="map-alert" id="map-error" role="alert" hidden></div>
      <div id="campus-map" class="campus-map"></div>
      <div class="map-caption"><span class="caption-pulse"></span> OpenStreetMap <i>·</i> Peta interaktif</div>
      <section class="building-card" id="building-card" hidden></section>
      <section class="detail-card" id="room-detail" aria-label="Detail ruangan" hidden></section>
    </section>
  </main>
<?php endif; ?>
<script>
  window.CAMPUSNAV = <?= json_encode([
      'baseUrl' => $siteBase,
      'apiUrl' => $siteBase . 'backend/api.php',
  ], JSON_UNESCAPED_SLASHES | JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT) ?>;
</script>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<script src="<?= campusnav_escape($siteBase) ?>frontend/assets/campusnav.js"></script>
</body>
</html>
