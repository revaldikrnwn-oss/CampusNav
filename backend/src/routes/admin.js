const express = require('express');
const db = require('../db');
const AppError = require('../errors');
const { authenticate, allowRoles } = require('../middleware/auth');

const router = express.Router();
router.use(authenticate);

const resources = {
  buildings: {
    roles: ['super_admin', 'admin_sarpras'],
    fields: ['kode_gedung', 'nama_gedung', 'deskripsi', 'latitude', 'longitude'],
    dbFields: { deskripsi: 'description' },
    required: ['kode_gedung', 'nama_gedung', 'latitude', 'longitude'],
    spatial: true,
    select: `SELECT id, kode_gedung, nama_gedung, description AS deskripsi, latitude, longitude,
                    ST_AsGeoJSON(boundary) AS boundary_geojson, created_at
             FROM buildings`
  },
  rooms: {
    roles: ['super_admin', 'admin_sarpras', 'operator'],
    fields: ['building_id', 'category_id', 'nama_ruangan', 'kode_ruangan', 'lantai',
      'latitude', 'longitude', 'foto_url', 'jam_operasional', 'deskripsi'],
    required: ['building_id', 'category_id', 'nama_ruangan', 'kode_ruangan', 'latitude', 'longitude'],
    spatial: true,
    select: `SELECT id, building_id, category_id, nama_ruangan, kode_ruangan, lantai,
                    latitude, longitude, foto_url, jam_operasional, deskripsi, created_at, updated_at
             FROM rooms`
  },
  categories: {
    roles: ['super_admin', 'admin_sarpras'],
    fields: ['nama_kategori', 'deskripsi'],
    required: ['nama_kategori'],
    select: 'SELECT id, nama_kategori, deskripsi, created_at FROM categories'
  },
  schedules: {
    roles: ['super_admin', 'admin_sarpras', 'operator'],
    fields: ['room_id', 'kode_mk', 'nama_mk', 'hari', 'jam_mulai', 'jam_selesai'],
    required: ['room_id', 'kode_mk', 'nama_mk', 'hari', 'jam_mulai', 'jam_selesai'],
    select: 'SELECT id, room_id, kode_mk, nama_mk, hari, jam_mulai, jam_selesai, created_at FROM schedules'
  }
};

function parseId(value) {
  const id = Number(value);
  if (!Number.isInteger(id) || id < 1) throw new AppError(400, 'ID tidak valid.');
  return id;
}

function validatePayload(resource, body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new AppError(400, 'Isi permintaan harus berupa objek JSON.');
  }
  const data = {};
  for (const field of resource.fields) {
    if (Object.prototype.hasOwnProperty.call(body, field)) data[field] = body[field];
  }
  for (const field of resource.required) {
    if (data[field] === undefined || data[field] === null || data[field] === '') {
      throw new AppError(400, `Kolom ${field} wajib diisi.`);
    }
  }
  if (resource.spatial) {
    for (const field of ['latitude', 'longitude']) {
      if (data[field] !== undefined) data[field] = Number(data[field]);
    }
    if ((data.latitude !== undefined && (!Number.isFinite(data.latitude) || data.latitude < -90 || data.latitude > 90)) ||
        (data.longitude !== undefined && (!Number.isFinite(data.longitude) || data.longitude < -180 || data.longitude > 180))) {
      throw new AppError(400, 'Koordinat latitude/longitude tidak valid.');
    }
  }
  for (const field of ['building_id', 'category_id', 'room_id', 'lantai']) {
    if (data[field] !== undefined) {
      data[field] = Number(data[field]);
      if (!Number.isInteger(data[field])) throw new AppError(400, `Kolom ${field} harus bilangan bulat.`);
    }
  }
  return data;
}

function resourceFor(req, res, next) {
  const resource = resources[req.params.resource];
  if (!resource) return next(new AppError(404, 'Modul admin tidak ditemukan.'));
  req.resource = resource;
  next();
}

router.use('/:resource', resourceFor, (req, res, next) => {
  allowRoles(...req.resource.roles)(req, res, next);
});

router.get('/:resource', async (req, res, next) => {
  try {
    const [rows] = await db.execute(`${req.resource.select} ORDER BY id DESC`);
    res.json(rows.map((row) => {
      if (row.boundary_geojson !== undefined) {
        return { ...row, boundary: row.boundary_geojson ? JSON.parse(row.boundary_geojson) : null };
      }
      return row;
    }));
  } catch (error) {
    next(error);
  }
});

router.post('/:resource', async (req, res, next) => {
  try {
    const resource = req.resource;
    const data = validatePayload(resource, req.body);
    const fields = Object.keys(data);
    const columns = [];
    const placeholders = [];
    const params = [];
    for (const field of fields) {
      if (resource.spatial && field === 'latitude') {
        columns.push('latitude', 'longitude', 'geom_point');
        placeholders.push(
          '?',
          '?',
          `ST_GeomFromText(CONCAT('POINT(', ? , ' ', ? , ')'), 4326)`
        );
        params.push(data.latitude, data.longitude, data.latitude, data.longitude);
      } else if (!(resource.spatial && field === 'longitude')) {
        columns.push(resource.dbFields?.[field] || field);
        placeholders.push('?');
        params.push(data[field]);
      }
    }
    if (resource.spatial) {
      columns.push('created_by');
      placeholders.push('?');
      params.push(req.user.id);
    }
    const [result] = await db.execute(
      `INSERT INTO ${req.params.resource} (${columns.join(', ')}) VALUES (${placeholders.join(', ')})`,
      params
    );
    res.status(201).json({ id: result.insertId });
  } catch (error) {
    next(error);
  }
});

router.put('/:resource/:id', async (req, res, next) => {
  try {
    const id = parseId(req.params.id);
    const resource = req.resource;
    const data = validatePayload(resource, req.body);
    const fields = Object.keys(data);
    if (!fields.length) throw new AppError(400, 'Tidak ada kolom yang dapat diperbarui.');
    const assignments = [];
    const params = [];
    if (resource.spatial) {
      const [existing] = await db.execute(
        `SELECT latitude, longitude FROM ${req.params.resource} WHERE id = ?`,
        [id]
      );
      if (!existing.length) throw new AppError(404, 'Data tidak ditemukan.');
      const latitude = data.latitude === undefined ? Number(existing[0].latitude) : data.latitude;
      const longitude = data.longitude === undefined ? Number(existing[0].longitude) : data.longitude;
      assignments.push('latitude = ?', 'longitude = ?',
        `geom_point = ST_GeomFromText(CONCAT('POINT(', ? , ' ', ? , ')'), 4326)`);
      params.push(latitude, longitude, latitude, longitude);
    }
    for (const field of fields) {
      if (!(resource.spatial && ['latitude', 'longitude'].includes(field))) {
        assignments.push(`${resource.dbFields?.[field] || field} = ?`);
        params.push(data[field]);
      }
    }
    params.push(id);
    const [result] = await db.execute(
      `UPDATE ${req.params.resource} SET ${assignments.join(', ')} WHERE id = ?`,
      params
    );
    if (!result.affectedRows) throw new AppError(404, 'Data tidak ditemukan.');
    res.json({ updated: true });
  } catch (error) {
    next(error);
  }
});

router.delete('/:resource/:id', async (req, res, next) => {
  try {
    const id = parseId(req.params.id);
    const [result] = await db.execute(`DELETE FROM ${req.params.resource} WHERE id = ?`, [id]);
    if (!result.affectedRows) throw new AppError(404, 'Data tidak ditemukan.');
    res.json({ deleted: true });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
