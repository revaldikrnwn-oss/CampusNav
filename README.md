# CampusNav

CampusNav is a native PHP campus map and room directory. Apache serves the PHP entry point directly; no Node.js, npm, Vite, or frontend build is required.

## Requirements

- XAMPP with PHP 8.1+ and the `pdo_mysql` and `mbstring` extensions enabled.
- Apache and MySQL/MariaDB running from the XAMPP Control Panel.
- A modern browser with internet access for Leaflet, OpenStreetMap tiles, and web fonts.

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
2. Import [`database/campusnav.sql`](database/campusnav.sql). It creates the `campusnav` database, tables, and clearly labeled demonstration data.
3. Copy the example configuration and set a private JWT secret:

   ```powershell
   if (-not (Test-Path config\.env)) { Copy-Item config\.env.example config\.env }
   C:\xampp\php\php.exe -r "echo bin2hex(random_bytes(32)), PHP_EOL;"
   ```

   Put the generated value in `APP_JWT_SECRET` in `config\.env`. The default database settings match a standard local XAMPP installation (`127.0.0.1:3306`, database `campusnav`, user `root`, empty password). If you changed the MySQL credentials or port, update `config\.env`.

The SQL uses ordinary `POINT` columns with longitude/latitude coordinates (SRID 0) so it works with XAMPP's bundled MariaDB as well as MySQL. The application stores `latitude` and `longitude` separately and uses `ST_Distance_Sphere` for nearest-room calculations. For an existing MySQL 8.4 table declared `POINT SRID 4326`, the API detects that SRID and uses MySQL's latitude/longitude axis order when reading and writing point geometries. If a `campusnav` database from the previous Node.js setup already exists on the same MySQL server, back it up first; import into a fresh database (or change `campusnav` in the SQL file's `CREATE DATABASE`/`USE` statements and set the matching `DB_NAME`). `CREATE TABLE IF NOT EXISTS` does not migrate old tables.

## Create the first administrator

From the project directory, run this once and follow the prompts:

```powershell
C:\xampp\php\php.exe backend\create-admin.php
```

Use the resulting username and password at `http://localhost/CampusNav/?page=admin/login`. The password must have at least 12 characters. Accounts are stored using PHP's `password_hash()`.

## Run and verify

After Apache and MySQL are running, open:

- Public map: `http://localhost/CampusNav/`
- Admin login: `http://localhost/CampusNav/?page=admin/login`
- API health check: `http://localhost/CampusNav/backend/api.php?route=health`

There are no separate backend/frontend server commands. The root [`index.php`](index.php) renders the application, and `.htaccess` disables directory listings and selects it as the directory index.

## Features and API

- Interactive OpenStreetMap map with building markers/boundaries, room markers, category and floor filters, search suggestions, room details, photos, and class schedules.
- Browser geolocation and the nearest room distance from `ST_Distance_Sphere`; the displayed walking guide is a straight line, not a road-network route.
- JWT login and role-protected CRUD for buildings, rooms, categories, and schedules.
- Public API routes: `health`, `categories`, `map`, `search`, `rooms/{id}`, and `navigation/nearest`.
- Admin API routes: `auth/login`, `auth/me`, and CRUD under `admin/{buildings|rooms|categories|schedules}`.

The `backend/` and `frontend/` folders also retain the original Node/Vite source for reference; they are not used by the native PHP application.
