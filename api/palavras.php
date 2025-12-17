<?php
header('Access-Control-Allow-Origin: *');
header('Content-Type: application/json; charset=UTF-8');
header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE');
header('Access-Control-Allow-Headers: Content-Type, Access-Control-Allow-Headers, Authorization, X-Requested-With');

require_once '../config/database.php';

$database = new Database();
$db = $database->getConnection();

$method = $_SERVER['REQUEST_METHOD'];

switch($method) {
    case 'GET':
        getPalavras($db);
        break;
    case 'POST':
        createPalavra($db);
        break;
    case 'PUT':
        updatePalavra($db);
        break;
    case 'DELETE':
        deletePalavra($db);
        break;
    default:
        http_response_code(405);
        echo json_encode(['message' => 'Método não permitido']);
        break;
}

// Buscar todas as palavras
function getPalavras($db) {
    $fase = isset($_GET['fase']) ? $_GET['fase'] : null;
    $categoria = isset($_GET['categoria']) ? $_GET['categoria'] : null;
    $id = isset($_GET['id']) ? $_GET['id'] : null;

    $query = "SELECT p.*, GROUP_CONCAT(s.silaba ORDER BY s.posicao SEPARATOR '-') as silabas_texto
              FROM palavras p
              LEFT JOIN silabas s ON p.id = s.palavra_id";

    $conditions = [];
    if ($id) $conditions[] = "p.id = :id";
    if ($fase) $conditions[] = "p. fase = :fase";
    if ($categoria) $conditions[] = "p.categoria = :categoria";

    if (count($conditions) > 0) {
        $query .= " WHERE " . implode(" AND ", $conditions);
    }

    $query .= " GROUP BY p.id ORDER BY p.id DESC";

    $stmt = $db->prepare($query);

    if ($id) $stmt->bindParam(':id', $id);
    if ($fase) $stmt->bindParam(':fase', $fase);
    if ($categoria) $stmt->bindParam(':categoria', $categoria);

    $stmt->execute();
    $palavras = $stmt->fetchAll();

    // Buscar sílabas separadas para cada palavra
    foreach ($palavras as &$palavra) {
        $stmt_silabas = $db->prepare("SELECT silaba FROM silabas WHERE palavra_id = ?  ORDER BY posicao");
        $stmt_silabas->execute([$palavra['id']]);
        $palavra['silabas'] = $stmt_silabas->fetchAll(PDO::FETCH_COLUMN);
    }

    echo json_encode($palavras);
}

// Criar nova palavra
function createPalavra($db) {
    $data = json_decode(file_get_contents("php://input"), true);

    if (!isset($data['palavra']) || !isset($data['fase']) || !isset($data['silabas'])) {
        http_response_code(400);
        echo json_encode(['message' => 'Dados incompletos']);
        return;
    }

    try {
        $db->beginTransaction();

        $query = "INSERT INTO palavras (palavra, categoria, fase, num_silabas, imagem_url, imagem_base64) 
                  VALUES (:palavra, :categoria, : fase, :num_silabas, :imagem_url, : imagem_base64)";

        $stmt = $db->prepare($query);
        $stmt->bindParam(':palavra', $data['palavra']);
        $stmt->bindParam(':categoria', $data['categoria']);
        $stmt->bindParam(': fase', $data['fase']);
        $num_silabas = count($data['silabas']);
        $stmt->bindParam(':num_silabas', $num_silabas);
        $stmt->bindParam(':imagem_url', $data['imagem_url']);
        $stmt->bindParam(':imagem_base64', $data['imagem_base64']);

        $stmt->execute();
        $palavra_id = $db->lastInsertId();

        // Inserir sílabas
        $query_silabas = "INSERT INTO silabas (palavra_id, silaba, posicao) VALUES (?, ?, ?)";
        $stmt_silabas = $db->prepare($query_silabas);

        foreach ($data['silabas'] as $index => $silaba) {
            $stmt_silabas->execute([$palavra_id, $silaba, $index + 1]);
        }

        $db->commit();

        http_response_code(201);
        echo json_encode([
            'message' => 'Palavra criada com sucesso',
            'id' => $palavra_id
        ]);
    } catch (Exception $e) {
        $db->rollBack();
        http_response_code(500);
        echo json_encode(['message' => 'Erro ao criar palavra:  ' . $e->getMessage()]);
    }
}

// Atualizar palavra
function updatePalavra($db) {
    $data = json_decode(file_get_contents("php://input"), true);

    if (!isset($data['id'])) {
        http_response_code(400);
        echo json_encode(['message' => 'ID não fornecido']);
        return;
    }

    try {
        $db->beginTransaction();

        $query = "UPDATE palavras SET 
                  palavra = :palavra, 
                  categoria = :categoria, 
                  fase = : fase, 
                  num_silabas = :num_silabas, 
                  imagem_url = :imagem_url,
                  imagem_base64 = :imagem_base64
                  WHERE id = :id";

        $stmt = $db->prepare($query);
        $stmt->bindParam(':id', $data['id']);
        $stmt->bindParam(':palavra', $data['palavra']);
        $stmt->bindParam(':categoria', $data['categoria']);
        $stmt->bindParam(':fase', $data['fase']);
        $num_silabas = count($data['silabas']);
        $stmt->bindParam(':num_silabas', $num_silabas);
        $stmt->bindParam(':imagem_url', $data['imagem_url']);
        $stmt->bindParam(':imagem_base64', $data['imagem_base64']);

        $stmt->execute();

        // Deletar sílabas antigas
        $stmt_delete = $db->prepare("DELETE FROM silabas WHERE palavra_id = ? ");
        $stmt_delete->execute([$data['id']]);

        // Inserir novas sílabas
        $query_silabas = "INSERT INTO silabas (palavra_id, silaba, posicao) VALUES (?, ?, ?)";
        $stmt_silabas = $db->prepare($query_silabas);

        foreach ($data['silabas'] as $index => $silaba) {
            $stmt_silabas->execute([$data['id'], $silaba, $index + 1]);
        }

        $db->commit();

        echo json_encode(['message' => 'Palavra atualizada com sucesso']);
    } catch (Exception $e) {
        $db->rollBack();
        http_response_code(500);
        echo json_encode(['message' => 'Erro ao atualizar palavra: ' .  $e->getMessage()]);
    }
}

// Deletar palavra
function deletePalavra($db) {
    $id = isset($_GET['id']) ? $_GET['id'] : null;

    if (!$id) {
        http_response_code(400);
        echo json_encode(['message' => 'ID não fornecido']);
        return;
    }

    try {
        $query = "DELETE FROM palavras WHERE id = ? ";
        $stmt = $db->prepare($query);
        $stmt->execute([$id]);

        if ($stmt->rowCount() > 0) {
            echo json_encode(['message' => 'Palavra deletada com sucesso']);
        } else {
            http_response_code(404);
            echo json_encode(['message' => 'Palavra não encontrada']);
        }
    } catch (Exception $e) {
        http_response_code(500);
        echo json_encode(['message' => 'Erro ao deletar palavra: ' . $e->getMessage()]);
    }
}
?>