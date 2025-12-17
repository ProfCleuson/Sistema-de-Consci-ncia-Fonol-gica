<?php
header('Access-Control-Allow-Origin: *');
header('Content-Type: application/json; charset=UTF-8');
header('Access-Control-Allow-Methods: POST');
header('Access-Control-Allow-Headers: Content-Type, Access-Control-Allow-Headers, Authorization, X-Requested-With');

$upload_dir = '../uploads/imagens/';

// Criar diretório se não existir
if (!file_exists($upload_dir)) {
    mkdir($upload_dir, 0777, true);
}

if ($_SERVER['REQUEST_METHOD'] === 'POST') {

    // Verificar se é upload de arquivo ou base64
    if (isset($_FILES['imagem']) && $_FILES['imagem']['error'] === UPLOAD_ERR_OK) {
        // Upload de arquivo
        $file_tmp = $_FILES['imagem']['tmp_name'];
        $file_name = $_FILES['imagem']['name'];
        $file_ext = strtolower(pathinfo($file_name, PATHINFO_EXTENSION));

        $allowed_extensions = ['jpg', 'jpeg', 'png', 'gif', 'webp'];

        if (! in_array($file_ext, $allowed_extensions)) {
            http_response_code(400);
            echo json_encode(['message' => 'Formato de arquivo não permitido']);
            exit;
        }

        $new_file_name = uniqid() . '.' . $file_ext;
        $destination = $upload_dir . $new_file_name;

        if (move_uploaded_file($file_tmp, $destination)) {
            echo json_encode([
                'success' => true,
                'url' => 'uploads/imagens/' . $new_file_name,
                'message' => 'Upload realizado com sucesso'
            ]);
        } else {
            http_response_code(500);
            echo json_encode(['message' => 'Erro ao fazer upload do arquivo']);
        }

    } elseif (isset($_POST['imagem_base64'])) {
        // Upload via base64
        $base64_string = $_POST['imagem_base64'];

        // Remover prefixo data:image/... ;base64,
        if (preg_match('/^data:image\/(\w+);base64,/', $base64_string, $type)) {
            $base64_string = substr($base64_string, strpos($base64_string, ',') + 1);
            $type = strtolower($type[1]);

            $allowed_types = ['jpg', 'jpeg', 'png', 'gif', 'webp'];
            if (!in_array($type, $allowed_types)) {
                http_response_code(400);
                echo json_encode(['message' => 'Formato de imagem não permitido']);
                exit;
            }

            $base64_string = base64_decode($base64_string);

            if ($base64_string === false) {
                http_response_code(400);
                echo json_encode(['message' => 'Base64 inválido']);
                exit;
            }

            $new_file_name = uniqid() . '.' . $type;
            $destination = $upload_dir . $new_file_name;

            if (file_put_contents($destination, $base64_string)) {
                echo json_encode([
                    'success' => true,
                    'url' => 'uploads/imagens/' . $new_file_name,
                    'message' => 'Upload realizado com sucesso'
                ]);
            } else {
                http_response_code(500);
                echo json_encode(['message' => 'Erro ao salvar arquivo']);
            }
        } else {
            http_response_code(400);
            echo json_encode(['message' => 'Base64 inválido']);
        }
    } else {
        http_response_code(400);
        echo json_encode(['message' => 'Nenhuma imagem fornecida']);
    }
} else {
    http_response_code(405);
    echo json_encode(['message' => 'Método não permitido']);
}
?>