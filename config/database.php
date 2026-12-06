<?php
declare(strict_types=1);

function campusnav_config(): array
{
    static $config;
    if ($config !== null) {
        return $config;
    }

    $config = [
        'DB_HOST' => '127.0.0.1',
        'DB_PORT' => '3306',
        'DB_NAME' => 'campusnav',
        'DB_USER' => 'root',
        'DB_PASSWORD' => '',
    ];

    $envFile = __DIR__ . '/.env';
    if (is_file($envFile)) {
        foreach (file($envFile, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) as $line) {
            $line = trim($line);
            if ($line === '' || $line[0] === '#' || !str_contains($line, '=')) {
                continue;
            }
            [$key, $value] = explode('=', $line, 2);
            $config[trim($key)] = trim(trim($value), "\"'");
        }
    }

    foreach (array_keys($config) as $key) {
        $environmentValue = getenv($key);
        if ($environmentValue !== false) {
            $config[$key] = $environmentValue;
        }
    }
    $secret = getenv('APP_JWT_SECRET');
    if ($secret !== false) {
        $config['APP_JWT_SECRET'] = $secret;
    }

    return $config;
}

function campusnav_db(): PDO
{
    static $pdo;
    if ($pdo instanceof PDO) {
        return $pdo;
    }

    $config = campusnav_config();
    $dsn = sprintf(
        'mysql:host=%s;port=%d;dbname=%s;charset=utf8mb4',
        $config['DB_HOST'],
        (int) $config['DB_PORT'],
        $config['DB_NAME']
    );

    $pdo = new PDO($dsn, $config['DB_USER'], $config['DB_PASSWORD'], [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
    ]);

    return $pdo;
}

function campusnav_jwt_secret(): string
{
    $secret = (string) (campusnav_config()['APP_JWT_SECRET'] ?? '');
    if (strlen($secret) < 32) {
        throw new RuntimeException('APP_JWT_SECRET must contain at least 32 characters.');
    }
    return $secret;
}
