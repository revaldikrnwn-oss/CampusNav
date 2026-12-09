const express = require('express');
const db = require('../db');
const AppError = require('../errors');

const router = express.Router();

router.get('/categories', async (req, res, next) => {
  try {
    const [categories] = await db.execute(
      'SELECT id, nama_kategori, deskripsi FROM categories ORDER BY nama_kategori'
    );
    res.json(categories);
  } catch (error) {
    next(error);
  }
});

router.get('/map', async (req, res, next) => {
  try {
    const [buildings] = await db.execute(
      `SELECT id, kode_gedung, nama_gedung, description AS deskripsi, latitude, longitude,
              ST_AsGeoJSON(boundary) AS boundary_geojson
       FROM buildings ORDER BY nama_gedung`
    );
    const [rooms] = await db.execute(
      `SELECT r.id, r.building_id, r.category_id, r.nama_ruangan, r.kode_ruangan,
              r.lantai, r.latitude, r.longitude, r.foto_url, r.jam_operasional,
              r.deskripsi, b.nama_gedung, b.kode_gedung, c.nama_kategori
       FROM rooms r
       JOIN buildings b ON b.id = r.building_id
       JOIN categories c ON c.id = r.category_id
       ORDER BY b.nama_gedung, r.lantai, r.nama_ruangan`
    );
    res.json({
      buildings: buildings.map((building) => ({
        ...building,
        boundary: building.boundary_geojson ? JSON.parse(building.boundary_geojson) : null
      })),
      rooms
    });
  } catch (error) {
    next(error);
  }
});

router.get('/search', async (req, res, next) => {
  try {
    const query = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    if (query.length < 2) return res.json([]);
    const pattern = `%${query}%`;
    const [rooms] = await db.execute(
      `SELECT DISTINCT r.id, r.nama_ruangan, r.kode_ruangan, r.lantai,
              r.latitude, r.longitude, r.foto_url, r.jam_operasional,
              r.building_id, r.category_id, b.nama_gedung, b.kode_gedung,
              c.nama_kategori
       FROM rooms r
       JOIN buildings b ON b.id = r.building_id
       JOIN categories c ON c.id = r.category_id
       LEFT JOIN schedules s ON s.room_id = r.id
       WHERE r.nama_ruangan LIKE ? OR r.kode_ruangan LIKE ?
          OR b.nama_gedung LIKE ? OR b.kode_gedung LIKE ?
          OR s.kode_mk LIKE ? OR s.nama_mk LIKE ?
       ORDER BY b.nama_gedung, r.nama_ruangan
       LIMIT 30`,
      [pattern, pattern, pattern, pattern, pattern, pattern]
    );
    res.json(rooms);
  } catch (error) {
    next(error);
  }
});

router.get('/rooms/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) throw new AppError(400, 'ID ruangan tidak valid.');
    const [rooms] = await db.execute(
      `SELECT r.id, r.building_id, r.category_id, r.nama_ruangan, r.kode_ruangan,
              r.lantai, r.latitude, r.longitude, r.foto_url, r.jam_operasional,
              r.deskripsi, b.nama_gedung, b.kode_gedung, c.nama_kategori
       FROM rooms r
       JOIN buildings b ON b.id = r.building_id
       JOIN categories c ON c.id = r.category_id
       WHERE r.id = ?`,
      [id]
    );
    if (!rooms.length) throw new AppError(404, 'Ruangan tidak ditemukan.');
    const [schedules] = await db.execute(
      `SELECT id, kode_mk, nama_mk, hari, jam_mulai, jam_selesai
       FROM schedules WHERE room_id = ?
       ORDER BY FIELD(hari,'Senin','Selasa','Rabu','Kamis','Jumat','Sabtu'), jam_mulai`,
      [id]
    );
    res.json({ ...rooms[0], schedules });
  } catch (error) {
    next(error);
  }
});

router.get('/navigation/nearest', async (req, res, next) => {
  try {
    const latitude = Number(req.query.lat);
    const longitude = Number(req.query.lng);
    if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90 ||
        !Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
      throw new AppError(400, 'Koordinat latitude/longitude tidak valid.');
    }
    const [rooms] = await db.execute(
      `SELECT r.id, r.building_id, r.category_id, r.nama_ruangan, r.kode_ruangan,
              r.latitude, r.longitude, r.lantai, r.foto_url, r.jam_operasional,
              r.deskripsi, b.nama_gedung, c.nama_kategori,
              ST_Distance_Sphere(
                r.geom_point,
                ST_GeomFromText(CONCAT('POINT(', ? , ' ', ? , ')'), 4326)
              ) AS distance_meters
       FROM rooms r
       JOIN buildings b ON b.id = r.building_id
       JOIN categories c ON c.id = r.category_id
       ORDER BY distance_meters LIMIT 1`,
      [latitude, longitude]
    );
    if (!rooms.length) throw new AppError(404, 'Belum ada data ruangan untuk tujuan terdekat.');
    res.json(rooms[0]);
  } catch (error) {
    next(error);
  }
});

module.exports = router;
