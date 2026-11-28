<?php
$secure = !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off';
session_set_cookie_params([
    'httponly' => true,
    'secure' => $secure,
    'samesite' => 'Strict'
]);
session_start();
header('Content-Type: application/json');
header('Cache-Control: no-store, private');

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    http_response_code(405);
    echo json_encode(['ok' => false, 'error' => 'Method not allowed']);
    exit;
}

$password = getenv('ADMIN_PASSWORD');
if (!is_string($password) || strlen($password) < 16) {
    http_response_code(503);
    echo json_encode(['ok' => false, 'error' => 'Admin password is not configured securely']);
    exit;
}

$body = json_decode(file_get_contents('php://input'), true);
$candidate = is_array($body) && isset($body['password']) && is_string($body['password'])
    ? $body['password']
    : '';
if (!hash_equals($password, $candidate)) {
    http_response_code(401);
    echo json_encode(['ok' => false, 'error' => 'Incorrect password']);
    exit;
}

session_regenerate_id(true);
$_SESSION['admin'] = true;
echo json_encode(['ok' => true]);
