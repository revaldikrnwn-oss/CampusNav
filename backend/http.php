<?php
declare(strict_types=1);

final class CampusNavHttpException extends RuntimeException
{
    public function __construct(
        public readonly int $status,
        string $message
    ) {
        parent::__construct($message);
    }
}

function campusnav_json(mixed $data, int $status = 200): never
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
    exit;
}

function campusnav_error(int $status, string $message): never
{
    throw new CampusNavHttpException($status, $message);
}

function campusnav_request_json(): array
{
    $raw = file_get_contents('php://input');
    $data = json_decode($raw === false ? '' : $raw, true);
    if (!is_array($data) || array_is_list($data)) {
        campusnav_error(400, 'Isi permintaan harus berupa objek JSON.');
    }
    return $data;
}

function campusnav_normalize_role(string $role): string
{
    $normalized = strtolower(trim($role));
    return match ($normalized) {
        'administrator', 'super admin', 'superadmin' => 'super_admin',
        'admin', 'admin sarpras', 'admin-sarpras' => 'admin_sarpras',
        default => $normalized,
    };
}

function campusnav_normalize_row(array $row): array
{
    foreach ([
        'id', 'building_id', 'category_id', 'lantai', 'room_id', 'schedule_id',
        'from_node_id', 'to_node_id', 'is_active', 'is_bidirectional',
        'total_buildings', 'total_rooms', 'total_route_points',
    ] as $field) {
        if (array_key_exists($field, $row) && $row[$field] !== null) {
            $row[$field] = (int) $row[$field];
        }
    }
    foreach (['latitude', 'longitude', 'distance_meters'] as $field) {
        if (array_key_exists($field, $row) && $row[$field] !== null) {
            $row[$field] = (float) $row[$field];
        }
    }
    if (isset($row['role']) && is_string($row['role'])) {
        $row['role'] = campusnav_normalize_role($row['role']);
    }
    return $row;
}
