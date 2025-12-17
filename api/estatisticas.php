<?php
header('Access-Control-Allow-Origin: *');
header('Content-Type: application/json; charset=UTF-8');
header('Access-Control-Allow-Methods: GET, POST');
header('Access-Control-Allow-Headers: Content-Type, Access-Control-Allow-Headers, Authorization, X-Requested-With');

require_once '../config/database.php';

$database = new Database();
$db = $database->getConnection();

$method = $_SERVER['REQUEST_METHOD'];

switch($method) {
    case 'GET':
        getEstatisticas($db);
        break;
    case 'POST':
        saveEstatistica($db);
        break;
    default:
        http_response_code(405);
        echo json_encode(['message' => 'Método não permitido']);
        break;
}

// Buscar estatísticas
function getEstatisticas($db) {
    $sessao_id = isset($_GET['sessao_id']) ? $_GET['sessao_id'] : null;
    $data_inicio = isset($_GET['data_inicio']) ? $_GET['data_inicio'] : null;
    $data_fim = isset($_GET['data_fim']) ? $_GET['data_fim'] : null;

    if ($sessao_id) {
        // Buscar estatísticas de uma sessão específica
        $query = "SELECT e.*, p.palavra, p.categoria 
                  FROM estatisticas e
                  LEFT JOIN palavras p ON e.palavra_id = p.id
                  WHERE e.sessao_id = :sessao_id
                  ORDER BY e.data_hora DESC";

        $stmt = $db->prepare($query);
        $stmt->bindParam(': sessao_id', $sessao_id);
    } else {
        // Buscar estatísticas gerais
        $query = "SELECT 
                    COUNT(*) as total_jogadas,
                    SUM(acertos) as total_acertos,
                    SUM(erros) as total_erros,
                    SUM(tentativas) as total_tentativas,
                    AVG(tempo_resposta) as tempo_medio,
                    fase,
                    DATE(data_hora) as data
                  FROM estatisticas
                  WHERE 1=1";

        if ($data_inicio) {
            $query .= " AND DATE(data_hora) >= :data_inicio";
        }
        if ($data_fim) {
            $query .= " AND DATE(data_hora) <= :data_fim";
        }

        $query .= " GROUP BY fase, DATE(data_hora) ORDER BY data_hora DESC";

        $stmt = $db->prepare($query);

        if ($data_inicio) $stmt->bindParam(':data_inicio', $data_inicio);
        if ($data_fim) $stmt->bindParam(':data_fim', $data_fim);
    }

    $stmt->execute();
    $estatisticas = $stmt->fetchAll();

    echo json_encode($estatisticas);
}

// Salvar estatística
function saveEstatistica($db) {
    $data = json_decode(file_get_contents("php://input"), true);

    if (!isset($data['fase']) || !isset($data['sessao_id'])) {
        http_response_code(400);
        echo json_encode(['message' => 'Dados incompletos']);
        return;
    }

    try {
        $query = "INSERT INTO estatisticas 
                  (sessao_id, palavra_id, fase, acertos, erros, tentativas, tempo_resposta) 
                  VALUES (:sessao_id, :palavra_id, :fase, :acertos, :erros, :tentativas, :tempo_resposta)";

        $stmt = $db->prepare($query);
        $stmt->bindParam(':sessao_id', $data['sessao_id']);
        $stmt->bindParam(':palavra_id', $data['palavra_id']);
        $stmt->bindParam(':fase', $data['fase']);
        $stmt->bindParam(':acertos', $data['acertos']);
        $stmt->bindParam(':erros', $data['erros']);
        $stmt->bindParam(':tentativas', $data['tentativas']);
        $stmt->bindParam(':tempo_resposta', $data['tempo_resposta']);

        $stmt->execute();

        http_response_code(201);
        echo json_encode([
            'message' => 'Estatística salva com sucesso',
            'id' => $db->lastInsertId()
        ]);
    } catch (Exception $e) {
        http_response_code(500);
        echo json_encode(['message' => 'Erro ao salvar estatística: ' . $e->getMessage()]);
    }
}
?>