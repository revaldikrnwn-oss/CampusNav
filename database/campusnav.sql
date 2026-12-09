CREATE DATABASE IF NOT EXISTS campusnav
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;
USE campusnav;

CREATE TABLE IF NOT EXISTS users (
  id INT NOT NULL AUTO_INCREMENT,
  username VARCHAR(50) NOT NULL,
  email VARCHAR(100) NOT NULL,
  password VARCHAR(255) NOT NULL,
  nama_lengkap VARCHAR(100) NOT NULL,
  role ENUM('super_admin','admin_sarpras','operator','user','Administrator') NOT NULL DEFAULT 'user',
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_username (username),
  UNIQUE KEY uq_users_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS categories (
  id INT NOT NULL AUTO_INCREMENT,
  nama_kategori VARCHAR(50) NOT NULL,
  deskripsi TEXT,
  created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_categories_name (nama_kategori)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS buildings (
  id INT NOT NULL AUTO_INCREMENT,
  kode_gedung VARCHAR(20) NOT NULL,
  nama_gedung VARCHAR(100) NOT NULL,
  description TEXT,
  latitude DECIMAL(10,7) NOT NULL,
  longitude DECIMAL(10,7) NOT NULL,
  geom_point POINT NOT NULL,
  boundary POLYGON NULL,
  created_by INT DEFAULT NULL,
  created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_buildings_code (kode_gedung),
  KEY idx_buildings_location (latitude, longitude),
  SPATIAL KEY sp_idx_buildings_point (geom_point),
  CONSTRAINT fk_buildings_created_by FOREIGN KEY (created_by)
    REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS rooms (
  id INT NOT NULL AUTO_INCREMENT,
  building_id INT NOT NULL,
  category_id INT NOT NULL,
  nama_ruangan VARCHAR(100) NOT NULL,
  kode_ruangan VARCHAR(30) NOT NULL,
  lantai INT NOT NULL DEFAULT 1,
  latitude DECIMAL(10,8) NOT NULL,
  longitude DECIMAL(11,8) NOT NULL,
  geom_point POINT NOT NULL,
  foto_url VARCHAR(255) DEFAULT NULL,
  jam_operasional VARCHAR(100) DEFAULT NULL,
  deskripsi TEXT,
  created_by INT DEFAULT NULL,
  created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_rooms_code (kode_ruangan),
  KEY idx_rooms_building (building_id),
  KEY idx_rooms_category (category_id),
  KEY idx_rooms_location (latitude, longitude),
  KEY idx_rooms_name (nama_ruangan),
  SPATIAL KEY sp_idx_rooms_point (geom_point),
  CONSTRAINT fk_rooms_building FOREIGN KEY (building_id)
    REFERENCES buildings (id) ON DELETE CASCADE,
  CONSTRAINT fk_rooms_category FOREIGN KEY (category_id)
    REFERENCES categories (id) ON DELETE RESTRICT,
  CONSTRAINT fk_rooms_created_by FOREIGN KEY (created_by)
    REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS schedules (
  id INT NOT NULL AUTO_INCREMENT,
  room_id INT NOT NULL,
  kode_mk VARCHAR(20) NOT NULL,
  nama_mk VARCHAR(100) NOT NULL,
  nama_dosen VARCHAR(150) DEFAULT NULL,
  hari ENUM('Senin','Selasa','Rabu','Kamis','Jumat','Sabtu') NOT NULL,
  jam_mulai TIME NOT NULL,
  jam_selesai TIME NOT NULL,
  created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_schedules_room (room_id),
  KEY idx_schedules_course (kode_mk),
  CONSTRAINT fk_schedules_room FOREIGN KEY (room_id)
    REFERENCES rooms (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS navigation_nodes (
  id INT NOT NULL AUTO_INCREMENT,
  nama_node VARCHAR(100) NOT NULL,
  building_id INT DEFAULT NULL,
  lantai INT DEFAULT NULL,
  latitude DECIMAL(10,8) NOT NULL,
  longitude DECIMAL(11,8) NOT NULL,
  deskripsi TEXT,
  created_by INT DEFAULT NULL,
  created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_navigation_nodes_building_floor (building_id, lantai),
  KEY idx_navigation_nodes_location (latitude, longitude),
  CONSTRAINT fk_navigation_nodes_building FOREIGN KEY (building_id)
    REFERENCES buildings (id) ON DELETE SET NULL,
  CONSTRAINT fk_navigation_nodes_created_by FOREIGN KEY (created_by)
    REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS navigation_edges (
  id INT NOT NULL AUTO_INCREMENT,
  from_node_id INT NOT NULL,
  to_node_id INT NOT NULL,
  distance_meters DECIMAL(9,2) NOT NULL,
  is_bidirectional TINYINT(1) NOT NULL DEFAULT 1,
  deskripsi TEXT,
  created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_navigation_edges_pair (from_node_id, to_node_id),
  KEY idx_navigation_edges_target (to_node_id),
  CONSTRAINT fk_navigation_edges_from FOREIGN KEY (from_node_id)
    REFERENCES navigation_nodes (id) ON DELETE CASCADE,
  CONSTRAINT fk_navigation_edges_to FOREIGN KEY (to_node_id)
    REFERENCES navigation_nodes (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO categories (nama_kategori, deskripsi)
SELECT 'Ruang Kuliah', 'Ruang kegiatan perkuliahan di lingkungan UBB'
WHERE NOT EXISTS (SELECT 1 FROM categories WHERE nama_kategori = 'Ruang Kuliah');
INSERT INTO categories (nama_kategori, deskripsi)
SELECT 'Kelas', 'Ruang kegiatan perkuliahan di lingkungan kampus'
WHERE NOT EXISTS (SELECT 1 FROM categories WHERE nama_kategori = 'Kelas');
INSERT INTO categories (nama_kategori, deskripsi)
SELECT 'Laboratorium', 'Laboratorium dan fasilitas praktikum UBB'
WHERE NOT EXISTS (SELECT 1 FROM categories WHERE nama_kategori = 'Laboratorium');
INSERT INTO categories (nama_kategori, deskripsi)
SELECT 'Kantor Dosen', 'Ruang kerja dosen dan layanan akademik'
WHERE NOT EXISTS (SELECT 1 FROM categories WHERE nama_kategori = 'Kantor Dosen');
INSERT INTO categories (nama_kategori, deskripsi)
SELECT 'Fasilitas Umum', 'Layanan umum, administrasi, dan fasilitas kampus UBB'
WHERE NOT EXISTS (SELECT 1 FROM categories WHERE nama_kategori = 'Fasilitas Umum');
UPDATE categories SET deskripsi = 'Ruang kegiatan perkuliahan di lingkungan UBB'
WHERE nama_kategori = 'Ruang Kuliah';
UPDATE categories SET deskripsi = 'Laboratorium dan fasilitas praktikum UBB'
WHERE nama_kategori = 'Laboratorium';
UPDATE categories SET deskripsi = 'Layanan umum, administrasi, dan fasilitas kampus UBB'
WHERE nama_kategori = 'Fasilitas Umum';

INSERT INTO buildings
  (kode_gedung, nama_gedung, description, latitude, longitude, geom_point)
VALUES
  ('UBB-MAIN', 'Universitas Bangka Belitung (Kampus Terpadu)', 'Titik pusat Kampus Terpadu UBB (Plus Code W3HH+JG), Balun Ijuk, Kecamatan Merawang, Kabupaten Bangka.', -2.0709276, 106.0787598, ST_GeomFromText('POINT(106.0787598 -2.0709276)')),
  ('REK-UBB', 'Rektorat Universitas Bangka Belitung', 'Pusat administrasi, rektorat, dan biro universitas.', -2.0695400, 106.0778500, ST_GeomFromText('POINT(106.0778500 -2.0695400)')),
  ('GALA-UBB', 'Gedung Antar Lembaga (GALA / LPMPP)', 'Lembaga Pengembangan Pembelajaran dan Penjaminan Mutu.', -2.0698610, 106.0775280, ST_GeomFromText('POINT(106.0775280 -2.0698610)')),
  ('BALAI-UBB', 'Balai Utama De Universitaria UBB', 'Gedung auditorium dan aula utama UBB.', -2.0693500, 106.0781500, ST_GeomFromText('POINT(106.0781500 -2.0693500)')),
  ('PERPUS-UBB', 'UPA Perpustakaan Universitas Bangka Belitung', 'Gedung layanan perpustakaan pusat dan ruang baca.', -2.0704500, 106.0773000, ST_GeomFromText('POINT(106.0773000 -2.0704500)')),
  ('FST-UBB', 'Fakultas Sains dan Teknik (FST)', 'Klaster gedung perkuliahan dan laboratorium teknik, kimia, pertambangan, dan sains.', -2.0708500, 106.0769500, ST_GeomFromText('POINT(106.0769500 -2.0708500)')),
  ('DHARMA-UBB', 'Gedung Dharma Pengabdian UBB', 'Gedung layanan akademik area FST.', -2.0706000, 106.0767500, ST_GeomFromText('POINT(106.0767500 -2.0706000)')),
  ('FPPB-UBB', 'Fakultas Pertanian, Perikanan dan Biologi (FPPB)', 'Gedung Semangat (Gedung E) dan kawasan laboratorium biologi serta akuakultur.', -2.0725500, 106.0781000, ST_GeomFromText('POINT(106.0781000 -2.0725500)')),
  ('FISIP-UBB', 'Fakultas Ilmu Sosial dan Ilmu Politik (FISIP)', 'Klaster gedung perkuliahan FISIP di area utara kampus.', -2.0692000, 106.0763000, ST_GeomFromText('POINT(106.0763000 -2.0692000)')),
  ('FEB-UBB', 'Fakultas Ekonomi dan Bisnis (FEB)', 'Gedung perkuliahan Manajemen, Akuntansi, Ekonomi, dan Bisnis Digital.', -2.0703500, 106.0758500, ST_GeomFromText('POINT(106.0758500 -2.0703500)')),
  ('FH-UBB', 'Fakultas Hukum (FH)', 'Kompleks gedung Fakultas Hukum di sisi barat laut kampus.', -2.0696500, 106.0761000, ST_GeomFromText('POINT(106.0761000 -2.0696500)')),
  ('FKIK-UBB', 'Fakultas Kedokteran dan Ilmu Kesehatan (FKIK)', 'Gedung Fakultas Kedokteran area timur laut Kampus Terpadu.', -2.0690500, 106.0782000, ST_GeomFromText('POINT(106.0782000 -2.0690500)')),
  ('KAMPUS-B', 'Kampus B UBB Pangkalpinang (Air Itam)', 'Fasilitas pendukung akademik dan kesehatan UBB di Pangkalpinang.', -2.1456000, 106.1498000, ST_GeomFromText('POINT(106.1498000 -2.1456000)'))
ON DUPLICATE KEY UPDATE
  nama_gedung = VALUES(nama_gedung),
  description = VALUES(description),
  latitude = VALUES(latitude),
  longitude = VALUES(longitude),
  geom_point = VALUES(geom_point);

INSERT INTO rooms
  (building_id, category_id, nama_ruangan, kode_ruangan, lantai, latitude, longitude,
   geom_point, foto_url, jam_operasional, deskripsi)
SELECT b.id, c.id, sample.nama_ruangan, sample.kode_ruangan, 1,
       b.latitude, b.longitude,
       ST_GeomFromText(CONCAT('POINT(', b.longitude, ' ', b.latitude, ')')),
       NULL, NULL, sample.deskripsi
FROM (
  SELECT 'UBB-MAIN' AS kode_gedung, 'Titik Direktori Kampus Terpadu' AS nama_ruangan, 'UBB-MAIN-DIR' AS kode_ruangan, 'Fasilitas Umum' AS nama_kategori, 'Koordinat awal mengikuti titik pusat kampus, bukan koordinat pintu atau ruang terukur. Verifikasi di lapangan.' AS deskripsi
  UNION ALL SELECT 'REK-UBB', 'Layanan Administrasi Rektorat', 'REK-UBB-LAYANAN', 'Fasilitas Umum', 'Titik awal memakai koordinat gedung rektorat; lokasi ruang layanan perlu verifikasi.'
  UNION ALL SELECT 'GALA-UBB', 'Ruang Layanan LPMPP', 'GALA-UBB-LAYANAN', 'Fasilitas Umum', 'Titik awal memakai koordinat GALA; nama ruang dan posisi di dalam gedung perlu verifikasi.'
  UNION ALL SELECT 'BALAI-UBB', 'Auditorium De Universitaria', 'BALAI-UBB-AULA', 'Fasilitas Umum', 'Titik awal memakai koordinat gedung; akses auditorium perlu verifikasi.'
  UNION ALL SELECT 'PERPUS-UBB', 'Ruang Baca Utama', 'PERPUS-UBB-BACA', 'Fasilitas Umum', 'Titik awal memakai koordinat perpustakaan; posisi ruang baca perlu verifikasi.'
  UNION ALL SELECT 'FST-UBB', 'Laboratorium Sains dan Teknik', 'FST-UBB-LAB', 'Laboratorium', 'Titik awal memakai koordinat klaster FST; laboratorium dan koordinat ruang spesifik perlu verifikasi.'
  UNION ALL SELECT 'DHARMA-UBB', 'Layanan Akademik FST', 'DHARMA-UBB-AKADEMIK', 'Fasilitas Umum', 'Titik awal memakai koordinat gedung; lokasi layanan di dalam gedung perlu verifikasi.'
  UNION ALL SELECT 'FPPB-UBB', 'Laboratorium Biologi dan Akuakultur', 'FPPB-UBB-LAB', 'Laboratorium', 'Titik awal memakai koordinat klaster FPPB; laboratorium dan koordinat ruang spesifik perlu verifikasi.'
  UNION ALL SELECT 'FISIP-UBB', 'Ruang Kuliah FISIP', 'FISIP-UBB-KULIAH', 'Ruang Kuliah', 'Titik awal memakai koordinat klaster fakultas; nomor dan posisi ruang kuliah perlu verifikasi.'
  UNION ALL SELECT 'FEB-UBB', 'Ruang Kuliah FEB', 'FEB-UBB-KULIAH', 'Ruang Kuliah', 'Titik awal memakai koordinat gedung fakultas; nomor dan posisi ruang kuliah perlu verifikasi.'
  UNION ALL SELECT 'FH-UBB', 'Ruang Kuliah FH', 'FH-UBB-KULIAH', 'Ruang Kuliah', 'Titik awal memakai koordinat kompleks fakultas; nomor dan posisi ruang kuliah perlu verifikasi.'
  UNION ALL SELECT 'FKIK-UBB', 'Laboratorium FKIK', 'FKIK-UBB-LAB', 'Laboratorium', 'Titik awal memakai koordinat gedung FKIK; nama laboratorium dan posisi ruang spesifik perlu verifikasi.'
  UNION ALL SELECT 'KAMPUS-B', 'Layanan Akademik dan Kesehatan Kampus B', 'KAMPUS-B-LAYANAN', 'Fasilitas Umum', 'Titik awal memakai koordinat Kampus B; fasilitas dan posisi ruang spesifik perlu verifikasi.'
) AS sample
JOIN buildings b ON b.kode_gedung = sample.kode_gedung
JOIN categories c ON c.nama_kategori = sample.nama_kategori
WHERE 1 = 1
ON DUPLICATE KEY UPDATE
  building_id = VALUES(building_id),
  category_id = VALUES(category_id),
  nama_ruangan = VALUES(nama_ruangan),
  lantai = VALUES(lantai),
  latitude = VALUES(latitude),
  longitude = VALUES(longitude),
  geom_point = VALUES(geom_point),
  jam_operasional = VALUES(jam_operasional),
  deskripsi = VALUES(deskripsi);

INSERT INTO schedules (room_id, kode_mk, nama_mk, hari, jam_mulai, jam_selesai)
SELECT room.id, demo.kode_mk, demo.nama_mk, demo.hari, demo.jam_mulai, demo.jam_selesai
FROM (
  SELECT 'FEB-UBB-KULIAH' AS kode_ruangan, 'DEMO001' AS kode_mk, 'Uji Jadwal Pemrograman Dasar' AS nama_mk, 'Senin' AS hari, '08:00:00' AS jam_mulai, '10:00:00' AS jam_selesai
  UNION ALL SELECT 'FISIP-UBB-KULIAH', 'DEMO002', 'Uji Jadwal Pengantar Sosiologi', 'Selasa', '10:00:00', '12:00:00'
  UNION ALL SELECT 'FST-UBB-LAB', 'DEMO003', 'Uji Jadwal Praktikum Sains Dasar', 'Rabu', '13:00:00', '15:00:00'
  UNION ALL SELECT 'FH-UBB-KULIAH', 'DEMO004', 'Uji Jadwal Pengantar Ilmu Hukum', 'Kamis', '09:00:00', '11:00:00'
  UNION ALL SELECT 'FPPB-UBB-LAB', 'DEMO005', 'Uji Jadwal Praktikum Biologi Dasar', 'Jumat', '08:00:00', '10:00:00'
) AS demo
JOIN rooms AS room ON room.kode_ruangan = demo.kode_ruangan
WHERE NOT EXISTS (
  SELECT 1
  FROM schedules AS existing
  WHERE existing.room_id = room.id
    AND existing.kode_mk = demo.kode_mk
);
