<?php
declare(strict_types=1);

require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/http.php';

function campusnav_base64url_encode(string $value): string
{
    return rtrim(strtr(base64_encode($value), '+/', '-_'), '=');
}

function campusnav_base64url_decode(string $value): string|false
{
    $padding = (4 - strlen($value) % 4) % 4;
    return base64_decode(strtr($value . str_repeat('=', $padding), '-_', '+/'), true);
}

function campusnav_create_token(array $user): string
{
    $now = time();
    $header = campusnav_base64url_encode(json_encode(['alg' => 'HS256', 'typ' => 'JWT']));
    $payload = campusnav_base64url_encode(json_encode([
        'sub' => (string) $user['id'],
        'iat' => $now,
        'exp' => $now + 28800,
    ]));
    $signature = campusnav_base64url_encode(
        hash_hmac('sha256', $header . '.' . $payload, campusnav_jwt_secret(), true)
    );
    return $header . '.' . $payload . '.' . $signature;
}

function campusnav_authorization_header(): string
{
    $headers = function_exists('getallheaders') ? getallheaders() : [];
    foreach ($headers as $name => $value) {
        if (strtolower((string) $name) === 'authorization') {
            return (string) $value;
        }
    }
    return (string) ($_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '');
}

function campusnav_current_user(PDO $db): array
{
    $header = campusnav_authorization_header();
    if (!preg_match('/^Bearer\s+(\S+)$/i', $header, $matches)) {
        campusnav_error(401, 'Autentikasi diperlukan.');
    }

    $parts = explode('.', $matches[1]);
    if (count($parts) !== 3) {
        campusnav_error(401, 'Token tidak valid atau sudah kedaluwarsa.');
    }

    [$encodedHeader, $encodedPayload, $encodedSignature] = $parts;
    $headerJson = campusnav_base64url_decode($encodedHeader);
    $payloadJson = campusnav_base64url_decode($encodedPayload);
    $signature = campusnav_base64url_decode($encodedSignature);
    if ($headerJson === false || $payloadJson === false || $signature === false) {
        campusnav_error(401, 'Token tidak valid atau sudah kedaluwarsa.');
    }

    $claims = json_decode($payloadJson, true);
    $tokenHeader = json_decode($headerJson, true);
    $expected = hash_hmac(
        'sha256',
        $encodedHeader . '.' . $encodedPayload,
        campusnav_jwt_secret(),
        true
    );
    if (
        !is_array($claims)
        || !is_array($tokenHeader)
        || ($tokenHeader['alg'] ?? null) !== 'HS256'
        || !hash_equals($expected, $signature)
        || !isset($claims['sub'], $claims['exp'])
        || (int) $claims['exp'] <= time()
        || !ctype_digit((string) $claims['sub'])
    ) {
        campusnav_error(401, 'Token tidak valid atau sudah kedaluwarsa.');
    }

    $statement = $db->prepare(
        'SELECT id, username, email, nama_lengkap, role
         FROM users WHERE id = ? AND is_active = 1'
    );
    $statement->execute([(int) $claims['sub']]);
    $user = $statement->fetch();
    if (!$user) {
        campusnav_error(401, 'Akun tidak aktif atau tidak ditemukan.');
    }
    return campusnav_normalize_row($user);
}

function campusnav_require_roles(array $user, array $roles): void
{
    if (!in_array($user['role'], $roles, true)) {
        campusnav_error(403, 'Anda tidak memiliki izin untuk tindakan ini.');
    }
}
