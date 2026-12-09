USE campusnav;

ALTER TABLE users
  MODIFY role ENUM('super_admin','admin_sarpras','operator','user','Administrator')
  NOT NULL DEFAULT 'user';

INSERT INTO categories (nama_kategori, deskripsi)
SELECT 'Kelas', 'Ruang kegiatan perkuliahan di lingkungan kampus'
WHERE NOT EXISTS (SELECT 1 FROM categories WHERE nama_kategori = 'Kelas');
INSERT INTO categories (nama_kategori, deskripsi)
SELECT 'Kantor Dosen', 'Ruang kerja dosen dan layanan akademik'
WHERE NOT EXISTS (SELECT 1 FROM categories WHERE nama_kategori = 'Kantor Dosen');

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
