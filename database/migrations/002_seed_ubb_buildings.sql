USE campusnav;

SET @building_srid = COALESCE(
  (SELECT ST_SRID(geom_point) FROM buildings LIMIT 1),
  0
);
SET @room_srid = COALESCE(
  (SELECT ST_SRID(geom_point) FROM rooms LIMIT 1),
  @building_srid
);

SET @has_description = (
  SELECT COUNT(*)
  FROM information_schema.columns
  WHERE table_schema = DATABASE()
    AND table_name = 'buildings'
    AND column_name = 'description'
);
SET @migration_sql = IF(
  @has_description = 0,
  'ALTER TABLE buildings ADD COLUMN description TEXT NULL',
  'SET @migration_noop = 1'
);
PREPARE migration_statement FROM @migration_sql;
EXECUTE migration_statement;
DEALLOCATE PREPARE migration_statement;

SET @has_legacy_description = (
  SELECT COUNT(*)
  FROM information_schema.columns
  WHERE table_schema = DATABASE()
    AND table_name = 'buildings'
    AND column_name = 'deskripsi'
);
SET @migration_sql = IF(
  @has_legacy_description > 0,
  'UPDATE buildings SET description = COALESCE(NULLIF(description, ''''), deskripsi)',
  'SET @migration_noop = 1'
);
PREPARE migration_statement FROM @migration_sql;
EXECUTE migration_statement;
DEALLOCATE PREPARE migration_statement;

ALTER TABLE buildings
  MODIFY latitude DECIMAL(10,7) NOT NULL,
  MODIFY longitude DECIMAL(10,7) NOT NULL;

INSERT INTO categories (nama_kategori, deskripsi)
SELECT 'Ruang Kuliah', 'Ruang kegiatan perkuliahan di lingkungan UBB'
WHERE NOT EXISTS (SELECT 1 FROM categories WHERE nama_kategori = 'Ruang Kuliah');
INSERT INTO categories (nama_kategori, deskripsi)
SELECT 'Laboratorium', 'Laboratorium dan fasilitas praktikum UBB'
WHERE NOT EXISTS (SELECT 1 FROM categories WHERE nama_kategori = 'Laboratorium');
INSERT INTO categories (nama_kategori, deskripsi)
SELECT 'Fasilitas Umum', 'Layanan umum, administrasi, dan fasilitas kampus UBB'
WHERE NOT EXISTS (SELECT 1 FROM categories WHERE nama_kategori = 'Fasilitas Umum');
UPDATE categories SET deskripsi = 'Ruang kegiatan perkuliahan di lingkungan UBB'
WHERE nama_kategori = 'Ruang Kuliah';
UPDATE categories SET deskripsi = 'Laboratorium dan fasilitas praktikum UBB'
WHERE nama_kategori = 'Laboratorium';
UPDATE categories SET deskripsi = 'Layanan umum, administrasi, dan fasilitas kampus UBB'
WHERE nama_kategori = 'Fasilitas Umum';

DELETE s
FROM schedules s
JOIN rooms r ON r.id = s.room_id
WHERE r.kode_ruangan = 'DEMO-A-101'
   OR r.building_id IN (SELECT id FROM buildings WHERE kode_gedung = 'DEMO-A');
DELETE FROM rooms WHERE kode_ruangan = 'DEMO-A-101';
DELETE FROM buildings WHERE kode_gedung = 'DEMO-A';

INSERT INTO buildings
  (kode_gedung, nama_gedung, latitude, longitude, geom_point, description)
VALUES
  ('UBB-MAIN', 'Universitas Bangka Belitung (Kampus Terpadu)', -2.0709276, 106.0787598,
   ST_GeomFromText(CONCAT('POINT(', IF(@building_srid = 4326, -2.0709276, 106.0787598), ' ', IF(@building_srid = 4326, 106.0787598, -2.0709276), ')'), @building_srid),
   'Titik pusat Kampus Terpadu UBB (Plus Code W3HH+JG), Balun Ijuk, Kecamatan Merawang, Kabupaten Bangka.'),
  ('REK-UBB', 'Rektorat Universitas Bangka Belitung', -2.0695400, 106.0778500,
   ST_GeomFromText(CONCAT('POINT(', IF(@building_srid = 4326, -2.0695400, 106.0778500), ' ', IF(@building_srid = 4326, 106.0778500, -2.0695400), ')'), @building_srid),
   'Pusat administrasi, rektorat, dan biro universitas.'),
  ('GALA-UBB', 'Gedung Antar Lembaga (GALA / LPMPP)', -2.0698610, 106.0775280,
   ST_GeomFromText(CONCAT('POINT(', IF(@building_srid = 4326, -2.0698610, 106.0775280), ' ', IF(@building_srid = 4326, 106.0775280, -2.0698610), ')'), @building_srid),
   'Lembaga Pengembangan Pembelajaran dan Penjaminan Mutu.'),
  ('BALAI-UBB', 'Balai Utama De Universitaria UBB', -2.0693500, 106.0781500,
   ST_GeomFromText(CONCAT('POINT(', IF(@building_srid = 4326, -2.0693500, 106.0781500), ' ', IF(@building_srid = 4326, 106.0781500, -2.0693500), ')'), @building_srid),
   'Gedung auditorium dan aula utama UBB.'),
  ('PERPUS-UBB', 'UPA Perpustakaan Universitas Bangka Belitung', -2.0704500, 106.0773000,
   ST_GeomFromText(CONCAT('POINT(', IF(@building_srid = 4326, -2.0704500, 106.0773000), ' ', IF(@building_srid = 4326, 106.0773000, -2.0704500), ')'), @building_srid),
   'Gedung layanan perpustakaan pusat dan ruang baca.'),
  ('FST-UBB', 'Fakultas Sains dan Teknik (FST)', -2.0708500, 106.0769500,
   ST_GeomFromText(CONCAT('POINT(', IF(@building_srid = 4326, -2.0708500, 106.0769500), ' ', IF(@building_srid = 4326, 106.0769500, -2.0708500), ')'), @building_srid),
   'Klaster gedung perkuliahan dan laboratorium teknik, kimia, pertambangan, dan sains.'),
  ('DHARMA-UBB', 'Gedung Dharma Pengabdian UBB', -2.0706000, 106.0767500,
   ST_GeomFromText(CONCAT('POINT(', IF(@building_srid = 4326, -2.0706000, 106.0767500), ' ', IF(@building_srid = 4326, 106.0767500, -2.0706000), ')'), @building_srid),
   'Gedung layanan akademik area FST.'),
  ('FPPB-UBB', 'Fakultas Pertanian, Perikanan dan Biologi (FPPB)', -2.0725500, 106.0781000,
   ST_GeomFromText(CONCAT('POINT(', IF(@building_srid = 4326, -2.0725500, 106.0781000), ' ', IF(@building_srid = 4326, 106.0781000, -2.0725500), ')'), @building_srid),
   'Gedung Semangat (Gedung E) dan kawasan laboratorium biologi serta akuakultur.'),
  ('FISIP-UBB', 'Fakultas Ilmu Sosial dan Ilmu Politik (FISIP)', -2.0692000, 106.0763000,
   ST_GeomFromText(CONCAT('POINT(', IF(@building_srid = 4326, -2.0692000, 106.0763000), ' ', IF(@building_srid = 4326, 106.0763000, -2.0692000), ')'), @building_srid),
   'Klaster gedung perkuliahan FISIP di area utara kampus.'),
  ('FEB-UBB', 'Fakultas Ekonomi dan Bisnis (FEB)', -2.0703500, 106.0758500,
   ST_GeomFromText(CONCAT('POINT(', IF(@building_srid = 4326, -2.0703500, 106.0758500), ' ', IF(@building_srid = 4326, 106.0758500, -2.0703500), ')'), @building_srid),
   'Gedung perkuliahan Manajemen, Akuntansi, Ekonomi, dan Bisnis Digital.'),
  ('FH-UBB', 'Fakultas Hukum (FH)', -2.0696500, 106.0761000,
   ST_GeomFromText(CONCAT('POINT(', IF(@building_srid = 4326, -2.0696500, 106.0761000), ' ', IF(@building_srid = 4326, 106.0761000, -2.0696500), ')'), @building_srid),
   'Kompleks gedung Fakultas Hukum di sisi barat laut kampus.'),
  ('FKIK-UBB', 'Fakultas Kedokteran dan Ilmu Kesehatan (FKIK)', -2.0690500, 106.0782000,
   ST_GeomFromText(CONCAT('POINT(', IF(@building_srid = 4326, -2.0690500, 106.0782000), ' ', IF(@building_srid = 4326, 106.0782000, -2.0690500), ')'), @building_srid),
   'Gedung Fakultas Kedokteran area timur laut Kampus Terpadu.'),
  ('KAMPUS-B', 'Kampus B UBB Pangkalpinang (Air Itam)', -2.1456000, 106.1498000,
   ST_GeomFromText(CONCAT('POINT(', IF(@building_srid = 4326, -2.1456000, 106.1498000), ' ', IF(@building_srid = 4326, 106.1498000, -2.1456000), ')'), @building_srid),
   'Fasilitas pendukung akademik dan kesehatan UBB di Pangkalpinang.')
ON DUPLICATE KEY UPDATE
  nama_gedung = VALUES(nama_gedung),
  latitude = VALUES(latitude),
  longitude = VALUES(longitude),
  geom_point = VALUES(geom_point),
  description = VALUES(description);

INSERT INTO rooms
  (building_id, category_id, nama_ruangan, kode_ruangan, lantai, latitude, longitude,
   geom_point, deskripsi)
SELECT b.id, c.id, sample.nama_ruangan, sample.kode_ruangan, 1, b.latitude, b.longitude,
       ST_GeomFromText(
         CONCAT(
           'POINT(',
           IF(@room_srid = 4326, b.latitude, b.longitude),
           ' ',
           IF(@room_srid = 4326, b.longitude, b.latitude),
           ')'
         ),
         @room_srid
       ),
       sample.deskripsi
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
  deskripsi = VALUES(deskripsi);
