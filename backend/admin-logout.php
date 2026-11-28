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

$_SESSION = [];
session_destroy();
setcookie(session_name(), '', [
    'expires' => time() - 42000,
    'path' => '/',
    'secure' => $secure,
    'httponly' => true,
    'samesite' => 'Strict'
]);
echo json_encode(['ok' => true]);
