# CampusNav

CampusNav is a native PHP campus map and room directory. Apache serves the PHP entry point directly; no Node.js, npm, Vite, or frontend build is required.

## Requirements

- XAMPP with PHP 8.1+ and the `pdo_mysql` and `mbstring` extensions enabled.
- Apache and MySQL/MariaDB running from the XAMPP Control Panel.
- A modern browser with internet access for map tiles and route services.

The current checkout is located at `D:\laragon\www\CampusNav`, outside XAMPP's default `C:\xampp\htdocs` document root. An Apache `Alias` for this checkout has been added to `C:\xampp\apache\conf\httpd.conf`, so XAMPP can serve the requested `http://localhost/CampusNav/` URL. If setting this up on another machine, add the following directives to that machine's `httpd.conf`:

1. Update the path if the project is elsewhere:

   ```apache
   Alias /CampusNav "D:/laragon/www/CampusNav"
   <Directory "D:/laragon/www/CampusNav">
       Options FollowSymLinks
       AllowOverride All
       Require all granted
   </Directory>
   ```

2. Save the file, then start Apache and MySQL in the XAMPP Control Panel.
3. If Apache cannot start because port 80 is already in use, stop the other Apache service first. In this environment, port 80 is currently served by Laragon's Apache; do not run both on port 80 at the same time.

Alternatively, copy the project to `C:\xampp\htdocs\CampusNav`; the Alias is then unnecessary.

## Database setup

1. Start MySQL from the XAMPP Control Panel and open `http://localhost/phpmyadmin`.
2. Import [`database/campusnav.sql`](database/campusnav.sql). It creates the `campusnav` database, tables, 13 UBB building records, and one clearly marked provisional room-directory point for each building.
3. Copy the example configuration and set a private JWT secret:

   ```powershell
   if (-not (Test-Path config\.env)) { Copy-Item config\.env.example config\.env }
   C:\xampp\php\php.exe -r "echo bin2hex(random_bytes(32)), PHP_EOL;"
   ```

   Put the generated value in `APP_JWT_SECRET` in `config\.env`. The default database settings match a standard local XAMPP installation (`127.0.0.1:3306`, database `campusnav`, user `root`, empty password). If you changed the MySQL credentials or port, update `config\.env`.

### Optional Google Maps

1. In Google Cloud Console, create/select a project, attach billing, enable **Maps JavaScript API** and **Places API**, then create an API key.
2. Restrict the key to **Websites (HTTP referrers)**, allowing your local URL (for example `http://localhost/*` and `http://localhost/CampusNav/*`), and restrict API access to the APIs above.
3. For the Native PHP/XAMPP app, copy the empty `VITE_GOOGLE_MAPS_API_KEY` entry from `config/.env.example` to `config/.env` and set your key. For the Vite app, copy `frontend/.env.example` to `frontend/.env` and set `VITE_GOOGLE_MAPS_API_KEY`.

The browser key is necessarily visible to users; never commit a real key. Without a key, or if Google Maps fails to load, the app automatically uses OpenStreetMap. Its layer selector offers Roadmap, Esri Satellite, and Hybrid imagery. Google Maps provides Roadmap/Satellite/Hybrid map types and driving directions. Walking routes use the campus navigation graph; driving routes use Google Directions or the public OSRM driving profile.

The Native PHP SQL uses ordinary `POINT` columns with longitude/latitude coordinates (SRID 0) so it works with XAMPP's bundled MariaDB as well as MySQL. The Node.js reference schema in `backend/sql/schema.sql` uses `POINT SRID 4326` with MySQL's latitude/longitude axis order. The application stores `latitude` and `longitude` separately and uses `ST_Distance_Sphere` for nearest-room calculations. If a `campusnav` database from the previous Node.js or PHP setup already exists, back it up and import [`database/migrations/002_seed_ubb_buildings.sql`](database/migrations/002_seed_ubb_buildings.sql) in phpMyAdmin; it migrates building descriptions and coordinates, removes the old demo record, and seeds UBB buildings and provisional room points. The migration detects the geometry SRID from existing points and writes points in that SRID's axis order. `CREATE TABLE IF NOT EXISTS` does not migrate old tables.

The building coordinates are the values provided for the UBB directory. Room-level names and surveyed coordinates were not provided, so the seeder creates clearly named provisional room points at each building coordinate; verify and replace those points with surveyed room data before relying on indoor navigation.

For an existing database, import [`database/migrations/003_add_wayfinding.sql`](database/migrations/003_add_wayfinding.sql) after migration 002. It adds the legacy `Administrator` role value, creates the `navigation_nodes` and `navigation_edges` tables, and seeds the `Kelas` and `Kantor Dosen` room categories. Fresh installs receive the same role value, tables, and categories from [`database/campusnav.sql`](database/campusnav.sql).

For existing room data, import [`database/migrations/004_remove_room_estimate_label.sql`](database/migrations/004_remove_room_estimate_label.sql) to remove only a trailing `(perkiraan)` or `(parkiran)` label from room names. New installs already use names without those labels.

For databases that do not yet have the wayfinding tables, import [`database/migrations/005_wayfinding_and_test_schedules.sql`](database/migrations/005_wayfinding_and_test_schedules.sql). It creates the expected node/edge tables without changing the existing user-role enum and inserts up to five idempotent test schedules linked to existing room codes. Fresh-install SQL snapshots also include the same test schedules.

For existing databases, import [`database/migrations/006_add_schedule_lecturer.sql`](database/migrations/006_add_schedule_lecturer.sql) to add the optional `schedules.nama_dosen` field. Fresh-install SQL snapshots already include it. The migration is safe to rerun. Existing schedule rows keep `nama_dosen` as `NULL` until an administrator fills it in.

### Public map search and GPS

The public map search covers rooms and buildings as well as schedule course names/codes, lecturer names, and days. Selecting a schedule focuses the map on its classroom, opens the room details, highlights the selected class time, and starts a route to the room.

Select **Gunakan Lokasi Saya** in the map toolbar or route panel and allow location access in the browser. The current position becomes the route origin; the Leaflet marker follows browser updates, and movement of at least 15 m refreshes the route. If permission is denied, the GPS position is unavailable, or the request times out, the page displays an error in Indonesian. When the origin is outside the destination campus area or the walking graph cannot provide a route, the map explains the fallback: Google walking directions when available, otherwise an OSRM route labeled as an estimate. The campus-origin threshold is checked against both UBB campuses.

The PHP public map reads `navigation_nodes` and `navigation_edges` from the read-only `GET navigation/graph` API route. Walking directions use Dijkstra with Haversine distances between graph nodes, plus straight-line connectors from the user's location and destination room to their nearest nodes. Graph-route walking time is estimated at 1.4 m/s. Add accurate walkway nodes and edges in the admin wayfinding workspace before relying on campus walking routes. If the graph is empty, disconnected, or the user's origin is outside the campus graph, the app clearly labels an external Google walking or OSRM driving-profile fallback.

When the navigation graph is populated, the map also reports the nearest navigation node to the user's location.

If you already installed the earlier PHP version, select the `campusnav` database in phpMyAdmin and import [`database/migrations/001_add_user_role.sql`](database/migrations/001_add_user_role.sql) before using registration. This adds the `user` role without changing existing accounts or room data.

## Create the first administrator

From the project directory, run this once and follow the prompts:

```powershell
C:\xampp\php\php.exe backend\create-admin.php
```

Use the resulting username and password at `http://localhost/CampusNav/?page=admin/login`. The password must have at least 12 characters. Accounts are stored using PHP's `password_hash()`.

## Accounts and roles

- Users can register at `http://localhost/CampusNav/?page=register`. Public registration always creates a regular `user` account; it cannot grant an admin role.
- After signing in, regular users land on `?page=dashboard`; the map's **Dashboard** button returns them there, while admin/operator accounts go to `?page=admin`.
- The user dashboard's **Keluar** button clears the saved login token and user data, then returns to the shared login page.
- `operator` uses the shared admin dashboard and can manage rooms and schedules, including their map coordinates; it does not receive administrator-only modules.
- `admin_sarpras` can manage buildings, rooms, categories, schedules, and regular user/operator accounts. It cannot grant or edit administrator roles.
- `super_admin` can manage all campus data, navigation nodes/connections, and accounts, including administrator roles. Legacy role values `Administrator`, `Super Admin`, and `superadmin` are treated as `super_admin`; `admin`, `Admin Sarpras`, and `admin-sarpras` map to the restricted `admin_sarpras` role. The app prevents deleting or disabling the last active super admin and prevents an admin from disabling or deleting their own account.
- Accounts are managed in the **Pengaturan Admin** dashboard module. New accounts created there need a password of at least 12 characters; an empty password when editing leaves the existing password unchanged.

## Run and verify

After Apache and MySQL are running, open:

- Public map: `http://localhost/CampusNav/`
- Admin login: `http://localhost/CampusNav/?page=admin/login`
- API health check: `http://localhost/CampusNav/backend/api.php?route=health`

There are no separate backend/frontend server commands. The root [`index.php`](index.php) renders the application, and `.htaccess` disables directory listings and selects it as the directory index.

## Features and API

- Interactive Google Maps (optional) or OpenStreetMap/Esri fallback with campus/building/room markers, map-type switcher, category and floor filters, search suggestions, room details, photos, and class schedules.
- Browser geolocation, nearest-room distance from `ST_Distance_Sphere`, campus-origin simulation for users more than 2 km away, walking directions through the campus navigation graph, and driving directions through Google Maps or the public OSRM driving profile.
- Public user registration, JWT login, and role-protected CRUD for accounts, buildings, rooms, categories, and schedules.
- Public API routes: `health`, `categories`, `map`, `search`, `rooms/{id}`, and `navigation/{nearest|graph}`.
- Auth API routes: `auth/register`, `auth/login`, and `auth/me`.
- Admin API routes: CRUD under `admin/{users|buildings|rooms|categories|schedules|nodes|edges}` and the protected `admin/stats` summary.
- Navigation nodes store a name, optional building/floor, and map coordinates. Each edge stores its start/end node, positive distance in meters, and whether travel is bidirectional. Deleting a node also deletes its connected edges.

The Native PHP/XAMPP app is served at `http://localhost/CampusNav/`. To run the separate React/Vite frontend in VS Code, copy `frontend/.env.example` to `frontend/.env`, set `VITE_API_URL` (and optionally the Google Maps key), then use:

```powershell
cd frontend
npm install
npm run dev
```

For a production frontend build, run `npm run build` in `frontend/`. The Node/Express API remains a separate reference backend and can be started with `npm install` then `npm run dev` in `backend/`.
