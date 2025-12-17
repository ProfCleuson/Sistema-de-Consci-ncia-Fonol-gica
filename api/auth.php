<?php
header('Access-Control-Allow-Origin: *');
header('Content-Type: application/json; charset=UTF-8');
header('Access-Control-Allow-Methods: POST');
header('Access-Control-Allow-Headers: Content-Type, Access-Control-Allow-Headers, Authorization, X-Requested-With');

// Corrigido o espaço no nome do arquivo
require_once '../config/database.php';

$database = new Database();
$db = $database->getConnection();

$method = $_SERVER['REQUEST_METHOD'];

if ($method === 'POST') {
    $data = json_decode(file_get_contents("php://input"), true);

    if (!isset($data['senha'])) {
        http_response_code(400);
        echo json_encode(['message' => 'Senha não fornecida']);
        exit;
    }

    $query = "SELECT valor FROM configuracoes WHERE chave = 'senha_professor'";
    $stmt = $db->prepare($query);
    $stmt->execute();
    $config = $stmt->fetch();

    if ($config && $config['valor'] === $data['senha']) {
        echo json_encode([
            'success' => true,
            'message' => 'Autenticação bem-sucedida'
        ]);
    } else {
        http_response_code(401);
        echo json_encode([
            'success' => false,
            'message' => 'Senha incorreta'
        ]);
    }
} else {
    http_response_code(405);
    echo json_encode(['message' => 'Método não permitido']);
}
?>