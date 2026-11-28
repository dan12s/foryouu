<?php
session_start();
header('Content-Type: application/json');
header('Cache-Control: no-store, private');

$file = __DIR__ . '/answers.json';
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

if ($method === 'OPTIONS') {
    http_response_code(204);
    exit;
}

function read_answers(string $file): array {
    if (!file_exists($file)) return [];
    $data = json_decode(file_get_contents($file), true);
    return is_array($data) ? $data : [];
}

function write_answers(string $file, array $answers): bool {
    $json = json_encode($answers, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES);
    return $json !== false && file_put_contents($file, $json, LOCK_EX) !== false;
}

$allowed = ['I forgive you', 'I need time', "I'm not ready"];

if ($method === 'GET') {
    if (empty($_SESSION['admin'])) {
        http_response_code(401);
        echo json_encode(['ok' => false, 'error' => 'Admin login required']);
        exit;
    }

    echo json_encode(['ok' => true, 'answers' => read_answers($file)]);
    exit;
}

if ($method === 'POST') {
    $body = json_decode(file_get_contents('php://input'), true);
    if (!is_array($body)) {
        http_response_code(400);
        echo json_encode(['ok' => false, 'error' => 'Invalid request body']);
        exit;
    }

    $answer = isset($body['answer']) ? trim((string) $body['answer']) : '';

    if (!in_array($answer, $allowed, true)) {
        http_response_code(422);
        echo json_encode(['ok' => false, 'error' => 'Invalid answer']);
        exit;
    }

    $answers = read_answers($file);
    $answers[] = [
        'id' => uniqid('', true),
        'answer' => $answer,
        'timestamp' => isset($body['timestamp']) ? (string) $body['timestamp'] : date(DATE_ATOM),
        'ip' => $_SERVER['REMOTE_ADDR'] ?? 'unknown'
    ];
    if (!write_answers($file, array_reverse($answers))) {
        http_response_code(500);
        echo json_encode(['ok' => false, 'error' => 'Could not save answer']);
        exit;
    }

    echo json_encode(['ok' => true]);
    exit;
}

if ($method === 'PATCH' || $method === 'DELETE') {
    if (empty($_SESSION['admin'])) {
        http_response_code(401);
        echo json_encode(['ok' => false, 'error' => 'Admin login required']);
        exit;
    }

    $body = json_decode(file_get_contents('php://input'), true);
    if (!is_array($body) || !isset($body['id']) || !is_string($body['id']) || $body['id'] === '') {
        http_response_code(400);
        echo json_encode(['ok' => false, 'error' => 'A response ID is required']);
        exit;
    }

    $answers = read_answers($file);
    $index = null;
    foreach ($answers as $answerIndex => $item) {
        if (isset($item['id']) && hash_equals((string) $item['id'], (string) $body['id'])) {
            $index = $answerIndex;
            break;
        }
    }

    if ($index === null) {
        http_response_code(404);
        echo json_encode(['ok' => false, 'error' => 'Response not found']);
        exit;
    }

    if ($method === 'PATCH') {
        $answer = isset($body['answer']) ? trim((string) $body['answer']) : '';
        if (!in_array($answer, $allowed, true)) {
            http_response_code(422);
            echo json_encode(['ok' => false, 'error' => 'Invalid answer']);
            exit;
        }
        $answers[$index]['answer'] = $answer;
    } else {
        array_splice($answers, $index, 1);
    }

    if (!write_answers($file, $answers)) {
        http_response_code(500);
        echo json_encode(['ok' => false, 'error' => 'Could not update responses']);
        exit;
    }

    echo json_encode(['ok' => true]);
    exit;
}

http_response_code(405);
echo json_encode(['ok' => false, 'error' => 'Method not allowed']);
