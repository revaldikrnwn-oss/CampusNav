<?php
declare(strict_types=1);

require_once __DIR__ . '/../config/database.php';

if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}

function campusnav_prompt(string $label): string
{
    fwrite(STDOUT, $label);
    $value = fgets(STDIN);
    return trim($value === false ? '' : $value);
}

try {
    $username = campusnav_prompt('Username: ');
    $email = campusnav_prompt('Email: ');
    $name = campusnav_prompt('Nama lengkap: ');
    $password = getenv('CAMPUSNAV_ADMIN_PASSWORD');
    if ($password === false || $password === '') {
        $password = campusnav_prompt('Password (min. 12 karakter; input terlihat): ');
    }

    if ($username === '' || !filter_var($email, FILTER_VALIDATE_EMAIL) || $name === '') {
        throw new RuntimeException('Username, email valid, dan nama lengkap wajib diisi.');
    }
    if (strlen($password) < 12) {
        throw new RuntimeException('Password admin harus memiliki minimal 12 karakter.');
    }

    $db = campusnav_db();
    $statement = $db->prepare(
        'INSERT INTO users (username, email, password, nama_lengkap, role, is_active)
         VALUES (?, ?, ?, ?, "super_admin", 1)'
    );
    $statement->execute([
        $username,
        $email,
        password_hash($password, PASSWORD_DEFAULT),
        $name,
    ]);
    fwrite(STDOUT, "Akun super_admin berhasil dibuat.\n");
} catch (Throwable $error) {
    fwrite(STDERR, 'Gagal membuat akun admin: ' . $error->getMessage() . "\n");
    exit(1);
}
