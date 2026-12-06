CREATE DATABASE IF NOT EXISTS campusnav
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_0900_ai_ci;
USE campusnav;

CREATE TABLE IF NOT EXISTS users (
  id INT NOT NULL AUTO_INCREMENT,
  username VARCHAR(50) NOT NULL,
  email VARCHAR(100) NOT NULL,
  password VARCHAR(255) NOT NULL,
  nama_lengkap VARCHAR(100) NOT NULL,
  role ENUM('super_admin','admin_sarpras','operator') DEFAULT 'operator',
  is_active TINYINT(1) DEFAULT 1,
  created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY username (username),
  UNIQUE KEY email (email),
  KEY idx_users_username (username)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS categories (
  id INT NOT NULL AUTO_INCREMENT,
  nama_kategori VARCHAR(50) NOT NULL,
  deskripsi TEXT,
  created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS buildings (
  id INT NOT NULL AUTO_INCREMENT,
  kode_gedung VARCHAR(20) NOT NULL,
  nama_gedung VARCHAR(100) NOT NULL,
  deskripsi TEXT,
  latitude DECIMAL(10,8) NOT NULL,
  longitude DECIMAL(11,8) NOT NULL,
  geom_point POINT NOT NULL SRID 4326,
  boundary POLYGON SRID 4326 DEFAULT NULL,
  created_by INT DEFAULT NULL,
  created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY kode_gedung (kode_gedung),
  KEY created_by (created_by),
  KEY idx_buildings_location (latitude, longitude),
  SPATIAL KEY sp_idx_buildings_point (geom_point),
  CONSTRAINT buildings_ibfk_1 FOREIGN KEY (created_by)
    REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS rooms (
  id INT NOT NULL AUTO_INCREMENT,
  building_id INT NOT NULL,
  category_id INT NOT NULL,
  nama_ruangan VARCHAR(100) NOT NULL,
  kode_ruangan VARCHAR(30) NOT NULL,
  lantai INT DEFAULT 1,
  latitude DECIMAL(10,8) NOT NULL,
  longitude DECIMAL(11,8) NOT NULL,
  geom_point POINT NOT NULL SRID 4326,
  foto_url VARCHAR(255) DEFAULT NULL,
  jam_operasional VARCHAR(100) DEFAULT NULL,
  deskripsi TEXT,
  created_by INT DEFAULT NULL,
  created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY kode_ruangan (kode_ruangan),
  KEY building_id (building_id),
  KEY category_id (category_id),
  KEY created_by (created_by),
  KEY idx_rooms_location (latitude, longitude),
  KEY idx_rooms_name (nama_ruangan),
  SPATIAL KEY sp_idx_rooms_point (geom_point),
  CONSTRAINT rooms_ibfk_1 FOREIGN KEY (building_id)
    REFERENCES buildings (id) ON DELETE CASCADE,
  CONSTRAINT rooms_ibfk_2 FOREIGN KEY (category_id)
    REFERENCES categories (id) ON DELETE RESTRICT,
  CONSTRAINT rooms_ibfk_3 FOREIGN KEY (created_by)
    REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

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
  KEY room_id (room_id),
  KEY idx_schedules_kode_mk (kode_mk),
  CONSTRAINT schedules_ibfk_1 FOREIGN KEY (room_id)
    REFERENCES rooms (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
