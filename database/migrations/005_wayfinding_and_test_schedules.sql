USE campusnav;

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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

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
