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
  role ENUM('super_admin','admin_sarpras','operator') NOT NULL DEFAULT 'operator',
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
  deskripsi TEXT,
  latitude DECIMAL(10,8) NOT NULL,
  longitude DECIMAL(11,8) NOT NULL,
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

INSERT INTO categories (nama_kategori, deskripsi) VALUES
  ('Ruang Kuliah', 'Contoh kategori ruang perkuliahan'),
  ('Laboratorium', 'Contoh kategori laboratorium'),
  ('Fasilitas Umum', 'Contoh kategori fasilitas umum')
ON DUPLICATE KEY UPDATE deskripsi = VALUES(deskripsi);

-- Demo coordinates near Universitas Bangka Belitung; replace with surveyed data.
INSERT INTO buildings
  (kode_gedung, nama_gedung, deskripsi, latitude, longitude, geom_point, boundary)
VALUES
  (
    'DEMO-A',
    'Gedung Perkuliahan (Contoh)',
    'Data ilustratif CampusNav; sesuaikan dengan survei lapangan.',
    -2.07850000,
    106.07900000,
    ST_GeomFromText('POINT(106.07900000 -2.07850000)'),
    ST_GeomFromText(
      'POLYGON((106.07880 -2.07870,106.07920 -2.07870,106.07920 -2.07830,106.07880 -2.07830,106.07880 -2.07870))'
    )
  )
ON DUPLICATE KEY UPDATE
  nama_gedung = VALUES(nama_gedung),
  deskripsi = VALUES(deskripsi),
  latitude = VALUES(latitude),
  longitude = VALUES(longitude),
  geom_point = VALUES(geom_point),
  boundary = VALUES(boundary);

INSERT INTO rooms
  (building_id, category_id, nama_ruangan, kode_ruangan, lantai, latitude, longitude,
   geom_point, foto_url, jam_operasional, deskripsi)
SELECT b.id, c.id, 'Ruang Kuliah Contoh 101', 'DEMO-A-101', 1,
       -2.07852000, 106.07901000,
       ST_GeomFromText('POINT(106.07901000 -2.07852000)'),
       NULL, 'Senin-Jumat, 07.00-17.00',
       'Ruangan ilustratif untuk menguji pencarian, peta, dan jadwal.'
FROM buildings b
JOIN categories c ON c.nama_kategori = 'Ruang Kuliah'
WHERE b.kode_gedung = 'DEMO-A'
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
SELECT r.id, 'DEMO101', 'Contoh Mata Kuliah', 'Senin', '08:00:00', '09:40:00'
FROM rooms r
WHERE r.kode_ruangan = 'DEMO-A-101'
  AND NOT EXISTS (
    SELECT 1 FROM schedules s
    WHERE s.room_id = r.id AND s.kode_mk = 'DEMO101'
      AND s.hari = 'Senin' AND s.jam_mulai = '08:00:00'
  );
