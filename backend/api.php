<?php
declare(strict_types=1);

require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/http.php';
require_once __DIR__ . '/auth.php';

function campusnav_geometry_srid(PDO $db, string $table): int
{
    static $cache = [];
    if (isset($cache[$table])) {
        return $cache[$table];
    }
    if (!in_array($table, ['buildings', 'rooms'], true)) {
        throw new LogicException('Unsupported spatial table.');
    }

    $statement = $db->query("SHOW CREATE TABLE `{$table}`");
    $definition = $statement->fetch(PDO::FETCH_NUM);
    if (!$definition || !preg_match('/`geom_point`\s+point\b[^,\r\n]*?\bSRID\s+(\d+)/i', $definition[1], $matches)) {
        return $cache[$table] = 0;
    }
    $srid = (int) $matches[1];
    if (!in_array($srid, [0, 4326], true)) {
        throw new RuntimeException("Unsupported geom_point SRID {$srid} in {$table}.");
    }
    return $cache[$table] = $srid;
}

function campusnav_point_sql(int $srid): string
{
    return $srid === 4326
        ? "ST_GeomFromText(CONCAT('POINT(', ?, ' ', ?, ')'), 4326)"
        : "ST_GeomFromText(CONCAT('POINT(', ?, ' ', ?, ')'))";
}

function campusnav_point_coordinates(int $srid, float $latitude, float $longitude): array
{
    // EPSG:4326 uses latitude/longitude axis order in MySQL; SRID 0 uses X/Y.
    return $srid === 4326
        ? [$latitude, $longitude]
        : [$longitude, $latitude];
}

function campusnav_validate_payload(array $resource, array $body): array
{
    $data = [];
    foreach ($resource['fields'] as $field) {
        if (array_key_exists($field, $body)) {
            $data[$field] = $body[$field];
        }
    }

    foreach ($resource['required'] as $field) {
        if (!isset($data[$field]) || $data[$field] === '') {
            campusnav_error(400, "Kolom {$field} wajib diisi.");
        }
    }
    foreach (['username', 'email', 'nama_lengkap', 'role', 'password', 'nama_dosen'] as $field) {
        if (
            array_key_exists($field, $data)
            && $data[$field] !== null
            && !is_string($data[$field])
        ) {
            campusnav_error(400, "Kolom {$field} harus berupa teks.");
        }
    }
    if (isset($data['nama_dosen'])) {
        $data['nama_dosen'] = trim($data['nama_dosen']);
        if ($data['nama_dosen'] === '') {
            $data['nama_dosen'] = null;
        } elseif (mb_strlen($data['nama_dosen'], 'UTF-8') > 150) {
            campusnav_error(400, 'Nama dosen maksimal 150 karakter.');
        }
    }

    foreach (['latitude', 'longitude'] as $field) {
        if (array_key_exists($field, $data)) {
            if (!is_numeric($data[$field])) {
                campusnav_error(400, "Kolom {$field} harus berupa angka.");
            }
            $data[$field] = (float) $data[$field];
            $minimum = $field === 'latitude' ? -90 : -180;
            $maximum = $field === 'latitude' ? 90 : 180;
            if (!is_finite($data[$field]) || $data[$field] < $minimum || $data[$field] > $maximum) {
                campusnav_error(400, 'Koordinat latitude/longitude tidak valid.');
            }
        }
    }

    foreach ([
        'building_id', 'category_id', 'room_id', 'lantai',
        'from_node_id', 'to_node_id', 'is_active', 'is_bidirectional',
    ] as $field) {
        if (array_key_exists($field, $data)) {
            if (
                ($data[$field] === '' || $data[$field] === null)
                && in_array($field, ['building_id', 'lantai'], true)
                && !in_array($field, $resource['required'], true)
            ) {
                $data[$field] = null;
                continue;
            }
            $value = filter_var($data[$field], FILTER_VALIDATE_INT);
            if (
                $value === false
                || (in_array($field, [
                    'building_id', 'category_id', 'room_id', 'from_node_id', 'to_node_id',
                ], true) && $value < 1)
                || (in_array($field, ['is_active', 'is_bidirectional'], true) && !in_array($value, [0, 1], true))
            ) {
                campusnav_error(400, "Kolom {$field} harus berupa bilangan bulat yang valid.");
            }
            $data[$field] = $value;
        }
    }

    if (array_key_exists('distance_meters', $data)) {
        if (
            !is_numeric($data['distance_meters'])
            || !is_finite((float) $data['distance_meters'])
            || (float) $data['distance_meters'] <= 0
            || (float) $data['distance_meters'] > 9999999.99
        ) {
            campusnav_error(400, 'Jarak antar-node harus berupa angka positif.');
        }
        $data['distance_meters'] = (float) $data['distance_meters'];
    }

    return $data;
}

function campusnav_validate_edge_nodes(PDO $db, array $data, ?int $id = null): void
{
    $current = [];
    if ($id !== null) {
        $statement = $db->prepare(
            'SELECT from_node_id, to_node_id FROM navigation_edges WHERE id = ?'
        );
        $statement->execute([$id]);
        $current = $statement->fetch() ?: [];
        if (!$current) {
            campusnav_error(404, 'Data tidak ditemukan.');
        }
    }

    $fromNodeId = (int) ($data['from_node_id'] ?? $current['from_node_id'] ?? 0);
    $toNodeId = (int) ($data['to_node_id'] ?? $current['to_node_id'] ?? 0);
    if ($fromNodeId > 0 && $fromNodeId === $toNodeId) {
        campusnav_error(400, 'Titik awal dan tujuan jalur harus berbeda.');
    }
}

function campusnav_select_room(PDO $db, int $id): array
{
    $statement = $db->prepare(
        'SELECT r.id, r.building_id, r.category_id, r.nama_ruangan, r.kode_ruangan,
                r.lantai, r.latitude, r.longitude, r.foto_url, r.jam_operasional,
                r.deskripsi, b.nama_gedung, b.kode_gedung, c.nama_kategori
         FROM rooms r
         JOIN buildings b ON b.id = r.building_id
         JOIN categories c ON c.id = r.category_id
         WHERE r.id = ?'
    );
    $statement->execute([$id]);
    $room = $statement->fetch();
    if (!$room) {
        campusnav_error(404, 'Ruangan tidak ditemukan.');
    }
    return campusnav_normalize_row($room);
}

function campusnav_public_route(PDO $db, string $route, string $method): never
{
    if ($method === 'GET' && $route === 'categories') {
        $rows = $db->query(
            'SELECT id, nama_kategori, deskripsi FROM categories ORDER BY nama_kategori'
        )->fetchAll();
        campusnav_json(array_map('campusnav_normalize_row', $rows));
    }

    if ($method === 'GET' && $route === 'map') {
        $buildings = $db->query(
            'SELECT id, kode_gedung, nama_gedung, description AS deskripsi, latitude, longitude,
                    ST_AsGeoJSON(boundary) AS boundary_geojson
             FROM buildings ORDER BY nama_gedung'
        )->fetchAll();
        foreach ($buildings as &$building) {
            $building = campusnav_normalize_row($building);
            $building['boundary'] = $building['boundary_geojson']
                ? json_decode($building['boundary_geojson'], true)
                : null;
            unset($building['boundary_geojson']);
        }
        unset($building);

        $rooms = $db->query(
            'SELECT r.id, r.building_id, r.category_id, r.nama_ruangan, r.kode_ruangan,
                    r.lantai, r.latitude, r.longitude, r.foto_url, r.jam_operasional,
                    r.deskripsi, b.nama_gedung, b.kode_gedung, c.nama_kategori
             FROM rooms r
             JOIN buildings b ON b.id = r.building_id
             JOIN categories c ON c.id = r.category_id
             ORDER BY b.nama_gedung, r.lantai, r.nama_ruangan'
        )->fetchAll();
        campusnav_json([
            'buildings' => $buildings,
            'rooms' => array_map('campusnav_normalize_row', $rooms),
        ]);
    }

    if ($method === 'GET' && $route === 'search') {
        $query = trim((string) ($_GET['q'] ?? ''));
        if (mb_strlen($query, 'UTF-8') < 2) {
            campusnav_json([]);
        }
        $pattern = '%' . $query . '%';
        $statement = $db->prepare(
            "SELECT r.id, r.nama_ruangan, r.kode_ruangan, r.lantai,
                    r.latitude, r.longitude, r.foto_url, r.jam_operasional,
                    r.building_id, r.category_id, b.nama_gedung, b.kode_gedung,
                    c.nama_kategori, s.id AS schedule_id,
                    s.kode_mk, s.nama_mk, s.nama_dosen, s.hari, s.jam_mulai, s.jam_selesai,
                    CASE WHEN s.id IS NULL THEN 'room' ELSE 'schedule' END AS result_type
             FROM rooms r
             JOIN buildings b ON b.id = r.building_id
             JOIN categories c ON c.id = r.category_id
             LEFT JOIN schedules s ON s.room_id = r.id
                AND (s.kode_mk LIKE ? OR s.nama_mk LIKE ?
                     OR s.nama_dosen LIKE ? OR s.hari LIKE ?)
             WHERE r.nama_ruangan LIKE ? OR r.kode_ruangan LIKE ?
                OR b.nama_gedung LIKE ? OR b.kode_gedung LIKE ?
                OR s.id IS NOT NULL
             ORDER BY (s.id IS NOT NULL) DESC, b.nama_gedung, r.nama_ruangan, s.hari, s.jam_mulai
             LIMIT 30"
        );
        $statement->execute(array_fill(0, 8, $pattern));
        campusnav_json(array_map('campusnav_normalize_row', $statement->fetchAll()));
    }

    if ($method === 'GET' && preg_match('#^rooms/([1-9][0-9]*)$#', $route, $matches)) {
        $room = campusnav_select_room($db, (int) $matches[1]);
        $statement = $db->prepare(
            "SELECT id, kode_mk, nama_mk, nama_dosen, hari, jam_mulai, jam_selesai
             FROM schedules WHERE room_id = ?
             ORDER BY FIELD(hari,'Senin','Selasa','Rabu','Kamis','Jumat','Sabtu'), jam_mulai"
        );
        $statement->execute([$room['id']]);
        $room['schedules'] = $statement->fetchAll();
        campusnav_json($room);
    }

    if ($method === 'GET' && $route === 'navigation/graph') {
        $nodes = $db->query(
            'SELECT id, nama_node, building_id, lantai, latitude, longitude
             FROM navigation_nodes ORDER BY id'
        )->fetchAll();
        $edges = $db->query(
            'SELECT id, from_node_id, to_node_id, distance_meters, is_bidirectional
             FROM navigation_edges ORDER BY id'
        )->fetchAll();
        campusnav_json([
            'nodes' => array_map('campusnav_normalize_row', $nodes),
            'edges' => array_map('campusnav_normalize_row', $edges),
        ]);
    }

    if ($method === 'GET' && $route === 'navigation/nearest') {
        $latitude = filter_var($_GET['lat'] ?? null, FILTER_VALIDATE_FLOAT);
        $longitude = filter_var($_GET['lng'] ?? null, FILTER_VALIDATE_FLOAT);
        if (
            $latitude === false || $longitude === false
            || $latitude < -90 || $latitude > 90
            || $longitude < -180 || $longitude > 180
        ) {
            campusnav_error(400, 'Koordinat latitude/longitude tidak valid.');
        }
        $srid = campusnav_geometry_srid($db, 'rooms');
        $pointSql = campusnav_point_sql($srid);
        $pointCoordinates = campusnav_point_coordinates($srid, (float) $latitude, (float) $longitude);
        $statement = $db->prepare(
            "SELECT r.id, r.building_id, r.category_id, r.nama_ruangan, r.kode_ruangan,
                    r.latitude, r.longitude, r.lantai, r.foto_url, r.jam_operasional,
                    r.deskripsi, b.nama_gedung, c.nama_kategori,
                    ST_Distance_Sphere(
                      r.geom_point,
                      {$pointSql}
                    ) AS distance_meters
             FROM rooms r
             JOIN buildings b ON b.id = r.building_id
             JOIN categories c ON c.id = r.category_id
             ORDER BY distance_meters
             LIMIT 1"
        );
        $statement->execute($pointCoordinates);
        $room = $statement->fetch();
        if (!$room) {
            campusnav_error(404, 'Belum ada data ruangan untuk tujuan terdekat.');
        }
        campusnav_json(campusnav_normalize_row($room));
    }

    campusnav_error(404, 'Endpoint tidak ditemukan.');
}

function campusnav_auth_route(PDO $db, string $route, string $method): never
{
    if ($route === 'auth/register' && $method === 'POST') {
        $body = campusnav_request_json();
        $username = $body['username'] ?? null;
        $email = $body['email'] ?? null;
        $name = $body['nama_lengkap'] ?? null;
        $password = $body['password'] ?? null;
        if (!is_string($username) || !preg_match('/^[A-Za-z0-9._-]{3,50}$/', trim($username))) {
            campusnav_error(400, 'Username harus 3–50 karakter (huruf, angka, titik, garis bawah, atau tanda hubung).');
        }
        $username = trim($username);
        if (!is_string($email) || !filter_var(trim($email), FILTER_VALIDATE_EMAIL) || strlen(trim($email)) > 100) {
            campusnav_error(400, 'Alamat email tidak valid.');
        }
        $email = trim($email);
        if (!is_string($name) || trim($name) === '' || mb_strlen(trim($name), 'UTF-8') > 100) {
            campusnav_error(400, 'Nama lengkap wajib diisi (maksimal 100 karakter).');
        }
        $name = trim($name);
        if (!is_string($password) || strlen($password) < 12) {
            campusnav_error(400, 'Password harus memiliki minimal 12 karakter.');
        }

        $statement = $db->prepare(
            'INSERT INTO users (username, email, password, nama_lengkap, role, is_active)
             VALUES (?, ?, ?, ?, "user", 1)'
        );
        $statement->execute([
            $username,
            $email,
            password_hash($password, PASSWORD_DEFAULT),
            $name,
        ]);
        $user = [
            'id' => (int) $db->lastInsertId(),
            'username' => $username,
            'email' => $email,
            'nama_lengkap' => $name,
            'role' => 'user',
        ];
        campusnav_json([
            'token' => campusnav_create_token($user),
            'user' => $user,
        ], 201);
    }

    if ($route === 'auth/login' && $method === 'POST') {
        $body = campusnav_request_json();
        $username = trim((string) ($body['username'] ?? ''));
        $password = $body['password'] ?? null;
        if ($username === '' || !is_string($password) || $password === '') {
            campusnav_error(400, 'Username dan password wajib diisi.');
        }
        $statement = $db->prepare(
            'SELECT id, username, email, password, nama_lengkap, role
             FROM users WHERE username = ? AND is_active = 1'
        );
        $statement->execute([$username]);
        $user = $statement->fetch();
        if (!$user || !password_verify($password, $user['password'])) {
            campusnav_error(401, 'Username atau password salah.');
        }
        unset($user['password']);
        campusnav_json([
            'token' => campusnav_create_token($user),
            'user' => campusnav_normalize_row($user),
        ]);
    }

    if ($route === 'auth/me' && $method === 'GET') {
        campusnav_json(['user' => campusnav_current_user($db)]);
    }

    campusnav_error(404, 'Endpoint autentikasi tidak ditemukan.');
}

function campusnav_admin_resources(): array
{
    return [
        'users' => [
            'roles' => ['super_admin', 'admin_sarpras'],
            'fields' => ['username', 'email', 'nama_lengkap', 'role', 'is_active', 'password'],
            'required' => ['username', 'email', 'nama_lengkap', 'role', 'is_active'],
            'spatial' => false,
            'select' => 'SELECT id, username, email, nama_lengkap, role, is_active, created_at, updated_at
                         FROM users',
        ],
        'buildings' => [
            'roles' => ['super_admin', 'admin_sarpras'],
            'fields' => ['kode_gedung', 'nama_gedung', 'deskripsi', 'latitude', 'longitude'],
            'dbFields' => ['deskripsi' => 'description'],
            'required' => ['kode_gedung', 'nama_gedung', 'latitude', 'longitude'],
            'spatial' => true,
            'select' => 'SELECT id, kode_gedung, nama_gedung, description AS deskripsi, latitude, longitude,
                                ST_AsGeoJSON(boundary) AS boundary_geojson, created_at
                         FROM buildings',
        ],
        'rooms' => [
            'roles' => ['super_admin', 'admin_sarpras', 'operator'],
            'fields' => [
                'building_id', 'category_id', 'nama_ruangan', 'kode_ruangan', 'lantai',
                'latitude', 'longitude', 'foto_url', 'jam_operasional', 'deskripsi',
            ],
            'required' => [
                'building_id', 'category_id', 'nama_ruangan', 'kode_ruangan', 'latitude', 'longitude',
            ],
            'spatial' => true,
            'select' => 'SELECT id, building_id, category_id, nama_ruangan, kode_ruangan, lantai,
                                latitude, longitude, foto_url, jam_operasional, deskripsi,
                                created_at, updated_at
                         FROM rooms',
        ],
        'categories' => [
            'roles' => ['super_admin', 'admin_sarpras'],
            'fields' => ['nama_kategori', 'deskripsi'],
            'required' => ['nama_kategori'],
            'spatial' => false,
            'select' => 'SELECT id, nama_kategori, deskripsi, created_at FROM categories',
        ],
        'schedules' => [
            'roles' => ['super_admin', 'admin_sarpras', 'operator'],
            'fields' => ['room_id', 'kode_mk', 'nama_mk', 'nama_dosen', 'hari', 'jam_mulai', 'jam_selesai'],
            'required' => ['room_id', 'kode_mk', 'nama_mk', 'hari', 'jam_mulai', 'jam_selesai'],
            'spatial' => false,
            'select' => 'SELECT id, room_id, kode_mk, nama_mk, nama_dosen, hari, jam_mulai, jam_selesai, created_at
                         FROM schedules',
        ],
        'nodes' => [
            'roles' => ['super_admin', 'admin_sarpras'],
            'table' => 'navigation_nodes',
            'fields' => ['nama_node', 'building_id', 'lantai', 'latitude', 'longitude', 'deskripsi'],
            'required' => ['nama_node', 'latitude', 'longitude'],
            'spatial' => false,
            'select' => 'SELECT id, nama_node, building_id, lantai, latitude, longitude, deskripsi, created_at
                         FROM navigation_nodes',
        ],
        'edges' => [
            'roles' => ['super_admin', 'admin_sarpras'],
            'table' => 'navigation_edges',
            'fields' => ['from_node_id', 'to_node_id', 'distance_meters', 'is_bidirectional', 'deskripsi'],
            'required' => ['from_node_id', 'to_node_id', 'distance_meters', 'is_bidirectional'],
            'spatial' => false,
            'select' => 'SELECT id, from_node_id, to_node_id, distance_meters, is_bidirectional, deskripsi, created_at
                         FROM navigation_edges',
        ],
    ];
}

function campusnav_validate_managed_user_role(array $actor, string $role): void
{
    $allowed = $actor['role'] === 'super_admin'
        ? ['user', 'operator', 'admin_sarpras', 'super_admin']
        : ['user', 'operator'];
    if (!in_array($role, $allowed, true)) {
        campusnav_error(403, 'Anda tidak dapat memberikan peran tersebut.');
    }
}

function campusnav_guard_user_mutation(PDO $db, array $actor, int $id, array $data, string $method): void
{
    $statement = $db->prepare('SELECT id, role, is_active FROM users WHERE id = ?');
    $statement->execute([$id]);
    $target = $statement->fetch();
    if (!$target) {
        campusnav_error(404, 'Data tidak ditemukan.');
    }

    $isSelf = (int) $target['id'] === (int) $actor['id'];
    if ($actor['role'] !== 'super_admin' && !in_array($target['role'], ['user', 'operator'], true)) {
        campusnav_error(403, 'Anda tidak memiliki izin untuk mengelola akun ini.');
    }
    if ($method === 'DELETE' && $isSelf) {
        campusnav_error(403, 'Anda tidak dapat menghapus akun yang sedang digunakan.');
    }
    if ($isSelf && (
        ($data['is_active'] ?? 1) === 0
        || (isset($data['role']) && $data['role'] !== 'super_admin')
    )) {
        campusnav_error(400, 'Anda tidak dapat menonaktifkan atau menurunkan peran akun sendiri.');
    }

    $targetRole = campusnav_normalize_row(['role' => $target['role']])['role'];
    $nextRole = $data['role'] ?? $targetRole;
    campusnav_validate_managed_user_role($actor, (string) $nextRole);
    $deactivatingAdmin = $targetRole === 'super_admin'
        && (int) $target['is_active'] === 1
        && ($method === 'DELETE' || $nextRole !== 'super_admin' || (int) ($data['is_active'] ?? 1) === 0);
    if ($deactivatingAdmin) {
        $count = (int) $db->query(
            "SELECT COUNT(*) FROM users
             WHERE LOWER(role) IN ('super_admin', 'administrator') AND is_active = 1"
        )->fetchColumn();
        if ($count <= 1) {
            campusnav_error(400, 'Akun super_admin aktif terakhir tidak dapat dihapus atau dinonaktifkan.');
        }
    }
}

function campusnav_admin_route(PDO $db, string $route, string $method): never
{
    if ($route === 'admin/stats' && $method === 'GET') {
        $user = campusnav_current_user($db);
        campusnav_require_roles($user, ['super_admin', 'admin_sarpras']);
        $metrics = [
            'total_buildings' => ['buildings', 'Total Gedung'],
            'total_rooms' => ['rooms', 'Total Ruangan'],
            'total_route_points' => ['navigation_nodes', 'Total Titik Rute'],
        ];
        $counts = array_fill_keys(array_keys($metrics), 0);
        $warnings = [];
        foreach ($metrics as $field => [$table, $label]) {
            try {
                $counts[$field] = (int) $db->query("SELECT COUNT(*) FROM `{$table}`")->fetchColumn();
            } catch (Throwable $error) {
                error_log("CampusNav admin stats failed for {$table}: {$error->getMessage()}");
                $warnings[] = "{$label} tidak dapat dihitung; menampilkan 0.";
            }
        }
        if ($warnings !== []) {
            $counts['warnings'] = $warnings;
        }
        campusnav_json($counts);
    }

    if (!preg_match('#^admin/([a-z]+)(?:/([1-9][0-9]*))?$#', $route, $matches)) {
        campusnav_error(404, 'Endpoint admin tidak ditemukan.');
    }
    $resourceName = $matches[1];
    $id = isset($matches[2]) ? (int) $matches[2] : null;
    $resources = campusnav_admin_resources();
    if (!isset($resources[$resourceName])) {
        campusnav_error(404, 'Modul admin tidak ditemukan.');
    }

    $user = campusnav_current_user($db);
    $resource = $resources[$resourceName];
    campusnav_require_roles($user, $resource['roles']);

    if ($method === 'GET' && $id === null) {
        $select = $resource['select'];
        if ($resourceName === 'users' && $user['role'] !== 'super_admin') {
            $select .= " WHERE role IN ('user', 'operator')";
        }
        $rows = $db->query($select . ' ORDER BY id DESC')->fetchAll();
        foreach ($rows as &$row) {
            $row = campusnav_normalize_row($row);
            if (array_key_exists('boundary_geojson', $row)) {
                $row['boundary'] = $row['boundary_geojson']
                    ? json_decode($row['boundary_geojson'], true)
                    : null;
                unset($row['boundary_geojson']);
            }
        }
        unset($row);
        campusnav_json($rows);
    }

    if ($method === 'POST' && $id === null) {
        $data = campusnav_validate_payload($resource, campusnav_request_json());
        if ($resourceName === 'edges') {
            campusnav_validate_edge_nodes($db, $data);
        }
        if ($resourceName === 'users') {
            campusnav_validate_managed_user_role($user, (string) $data['role']);
            $password = $data['password'] ?? null;
            if (!is_string($password) || strlen($password) < 12) {
                campusnav_error(400, 'Password akun harus memiliki minimal 12 karakter.');
            }
            if (!preg_match('/^[A-Za-z0-9._-]{3,50}$/', (string) $data['username'])) {
                campusnav_error(400, 'Format username tidak valid.');
            }
            if (!filter_var($data['email'], FILTER_VALIDATE_EMAIL) || strlen((string) $data['email']) > 100) {
                campusnav_error(400, 'Alamat email tidak valid.');
            }
            if (mb_strlen((string) $data['nama_lengkap'], 'UTF-8') > 100) {
                campusnav_error(400, 'Nama lengkap maksimal 100 karakter.');
            }
            $data['password'] = password_hash($password, PASSWORD_DEFAULT);
        }
        $srid = $resource['spatial'] ? campusnav_geometry_srid($db, $resourceName) : 0;
        $columns = [];
        $placeholders = [];
        $params = [];
        foreach ($resource['fields'] as $field) {
            if (!array_key_exists($field, $data)) {
                continue;
            }
            if ($resource['spatial'] && $field === 'latitude') {
                $columns[] = 'latitude';
                $columns[] = 'longitude';
                $columns[] = 'geom_point';
                $placeholders[] = '?';
                $placeholders[] = '?';
                $placeholders[] = campusnav_point_sql($srid);
                $params[] = $data['latitude'];
                $params[] = $data['longitude'];
                array_push(
                    $params,
                    ...campusnav_point_coordinates($srid, $data['latitude'], $data['longitude'])
                );
            } elseif (!($resource['spatial'] && $field === 'longitude')) {
                $columns[] = $resource['dbFields'][$field] ?? $field;
                $placeholders[] = '?';
                $params[] = $data[$field];
            }
        }
        if ($resource['spatial']) {
            $columns[] = 'created_by';
            $placeholders[] = '?';
            $params[] = $user['id'];
        }
        $sql = sprintf(
            'INSERT INTO %s (%s) VALUES (%s)',
            $resource['table'] ?? $resourceName,
            implode(', ', $columns),
            implode(', ', $placeholders)
        );
        $statement = $db->prepare($sql);
        $statement->execute($params);
        campusnav_json(['id' => (int) $db->lastInsertId()], 201);
    }

    if ($method === 'PUT' && $id !== null) {
        $data = campusnav_validate_payload($resource, campusnav_request_json());
        if ($resourceName === 'edges') {
            campusnav_validate_edge_nodes($db, $data, $id);
        }
        if ($resourceName === 'users') {
            campusnav_guard_user_mutation($db, $user, $id, $data, 'PUT');
            if (isset($data['username']) && !preg_match('/^[A-Za-z0-9._-]{3,50}$/', (string) $data['username'])) {
                campusnav_error(400, 'Format username tidak valid.');
            }
            if (isset($data['email']) && (!filter_var($data['email'], FILTER_VALIDATE_EMAIL) || strlen((string) $data['email']) > 100)) {
                campusnav_error(400, 'Alamat email tidak valid.');
            }
            if (isset($data['nama_lengkap']) && mb_strlen((string) $data['nama_lengkap'], 'UTF-8') > 100) {
                campusnav_error(400, 'Nama lengkap maksimal 100 karakter.');
            }
            if (array_key_exists('password', $data)) {
                if ($data['password'] === '') {
                    unset($data['password']);
                } elseif (!is_string($data['password']) || strlen($data['password']) < 12) {
                    campusnav_error(400, 'Password akun harus memiliki minimal 12 karakter.');
                } else {
                    $data['password'] = password_hash($data['password'], PASSWORD_DEFAULT);
                }
            }
        }
        if ($data === []) {
            campusnav_error(400, 'Tidak ada kolom yang dapat diperbarui.');
        }
        $assignments = [];
        $params = [];
        if ($resource['spatial']) {
            $srid = campusnav_geometry_srid($db, $resourceName);
            $statement = $db->prepare(
                "SELECT latitude, longitude FROM {$resourceName} WHERE id = ?"
            );
            $statement->execute([$id]);
            $existing = $statement->fetch();
            if (!$existing) {
                campusnav_error(404, 'Data tidak ditemukan.');
            }
            $latitude = $data['latitude'] ?? (float) $existing['latitude'];
            $longitude = $data['longitude'] ?? (float) $existing['longitude'];
            $assignments[] = 'latitude = ?';
            $assignments[] = 'longitude = ?';
            $assignments[] = 'geom_point = ' . campusnav_point_sql($srid);
            array_push(
                $params,
                $latitude,
                $longitude,
                ...campusnav_point_coordinates($srid, (float) $latitude, (float) $longitude)
            );
        }
        foreach ($data as $field => $value) {
            if ($resource['spatial'] && in_array($field, ['latitude', 'longitude'], true)) {
                continue;
            }
            $databaseField = $resource['dbFields'][$field] ?? $field;
            $assignments[] = "{$databaseField} = ?";
            $params[] = $value;
        }
        $params[] = $id;
        $statement = $db->prepare(
            sprintf('UPDATE %s SET %s WHERE id = ?', $resource['table'] ?? $resourceName, implode(', ', $assignments))
        );
        $statement->execute($params);
        if ($statement->rowCount() === 0) {
            $check = $db->prepare("SELECT id FROM {$resourceName} WHERE id = ?");
            $check->execute([$id]);
            if (!$check->fetch()) {
                campusnav_error(404, 'Data tidak ditemukan.');
            }
        }
        campusnav_json(['updated' => true]);
    }

    if ($method === 'DELETE' && $id !== null) {
        if ($resourceName === 'users') {
            campusnav_guard_user_mutation($db, $user, $id, [], 'DELETE');
        }
        $tableName = $resource['table'] ?? $resourceName;
        $statement = $db->prepare("DELETE FROM {$tableName} WHERE id = ?");
        $statement->execute([$id]);
        if ($statement->rowCount() === 0) {
            campusnav_error(404, 'Data tidak ditemukan.');
        }
        campusnav_json(['deleted' => true]);
    }

    campusnav_error(405, 'Metode permintaan tidak diizinkan.');
}

try {
    $db = campusnav_db();
    $route = trim((string) ($_GET['route'] ?? ''), '/');
    $method = strtoupper((string) ($_SERVER['REQUEST_METHOD'] ?? 'GET'));

    if ($route === 'health' && $method === 'GET') {
        $db->query('SELECT 1');
        campusnav_json(['status' => 'ok']);
    }
    if (str_starts_with($route, 'auth/')) {
        campusnav_auth_route($db, $route, $method);
    }
    if (str_starts_with($route, 'admin/')) {
        campusnav_admin_route($db, $route, $method);
    }
    campusnav_public_route($db, $route, $method);
} catch (CampusNavHttpException $error) {
    campusnav_json(['error' => $error->getMessage()], $error->status);
} catch (PDOException $error) {
    $driverCode = (int) ($error->errorInfo[1] ?? 0);
    if (in_array($driverCode, [1062, 1451, 1452], true)) {
        campusnav_json(['error' => 'Kode unik sudah digunakan atau data terkait masih dipakai.'], 409);
    }
    error_log('CampusNav database error: ' . $error->getMessage());
    campusnav_json(['error' => 'Database tidak dapat memproses permintaan.'], 500);
} catch (Throwable $error) {
    error_log('CampusNav API error: ' . $error->getMessage());
    campusnav_json(['error' => 'Terjadi kesalahan pada server.'], 500);
}
