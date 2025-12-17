// ============================================
// SISTEMA DE CONSCIÊNCIA FONOLÓGICA - API CLIENT
// Cliente para consumir a API do backend
// ============================================

const API_BASE_URL = './api';

// ===== CLASSE PARA GERENCIAR CHAMADAS À API =====
class ApiClient {
    constructor(baseUrl) {
        this.baseUrl = baseUrl;
    }

    async request(endpoint, options = {}) {
        const url = `${this.baseUrl}/${endpoint}`;

        const config = {
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            },
            ...options
        };

        try {
            const response = await fetch(url, config);
            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || 'Erro na requisição');
            }

            return data;
        } catch (error) {
            console. error('Erro na requisição:', error);
            throw error;
        }
    }

    // ===== PALAVRAS =====
    async getPalavras(params = {}) {
        const queryString = new URLSearchParams(params).toString();
        const endpoint = `palavras.php${queryString ? '?' + queryString : ''}`;
        return this.request(endpoint, { method: 'GET' });
    }

    async getPalavra(id) {
        return this.request(`palavras.php? id=${id}`, { method: 'GET' });
    }

    async createPalavra(palavraData) {
        return this.request('palavras.php', {
            method: 'POST',
            body: JSON.stringify(palavraData)
        });
    }

    async updatePalavra(palavraData) {
        return this.request('palavras.php', {
            method: 'PUT',
            body: JSON.stringify(palavraData)
        });
    }

    async deletePalavra(id) {
        return this.request(`palavras.php?id=${id}`, {
            method: 'DELETE'
        });
    }

    // ===== ESTATÍSTICAS =====
    async getEstatisticas(params = {}) {
        const queryString = new URLSearchParams(params).toString();
        const endpoint = `estatisticas.php${queryString ? '?' + queryString : ''}`;
        return this.request(endpoint, { method: 'GET' });
    }

    async saveEstatistica(estatisticaData) {
        return this. request('estatisticas.php', {
            method: 'POST',
            body: JSON.stringify(estatisticaData)
        });
    }

    // ===== AUTENTICAÇÃO =====
    async verificarSenha(senha) {
        return this.request('auth.php', {
            method: 'POST',
            body:  JSON.stringify({ senha })
        });
    }

    // ===== UPLOAD DE IMAGEM =====
    async uploadImagem(file) {
        const formData = new FormData();
        formData.append('imagem', file);

        return fetch(`${this.baseUrl}/upload.php`, {
            method: 'POST',
            body: formData
        }).then(res => res.json());
    }

    async uploadImagemBase64(base64String) {
        const formData = new FormData();
        formData.append('imagem_base64', base64String);

        return fetch(`${this.baseUrl}/upload.php`, {
            method: 'POST',
            body: formData
        }).then(res => res.json());
    }
}

// ===== INSTÂNCIA GLOBAL DA API =====
const api = new ApiClient(API_BASE_URL);

// ===== FUNÇÕES AUXILIARES PARA O SISTEMA =====

// Gerar ID único para sessão
function gerarSessaoId() {
    return 'sessao_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
}

// Obter ou criar sessão
function obterSessaoId() {
    let sessaoId = sessionStorage.getItem('sessao_id');
    if (!sessaoId) {
        sessaoId = gerarSessaoId();
        sessionStorage.setItem('sessao_id', sessaoId);
    }
    return sessaoId;
}