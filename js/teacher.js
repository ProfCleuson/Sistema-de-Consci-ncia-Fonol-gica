// ============================================
// SISTEMA DE CONSCIÊNCIA FONOLÓGICA - TEACHER.JS
// Funções do modo professor
// ============================================

// ===== VARIÁVEIS GLOBAIS DO PROFESSOR =====
let isTeacherMode = false;
let editingWordId = null;

// ===== INICIALIZAÇÃO DO MODO PROFESSOR =====
document.addEventListener('DOMContentLoaded', function() {
    // Event listeners para o formulário
    const newWordInput = document.getElementById('newWord');
    if (newWordInput) {
        newWordInput.addEventListener('input', updateSyllablePreview);
    }

    // Event listeners para inputs de sílabas
    const syllableInputs = document.querySelectorAll('#syllableInputs .syllable-input');
    syllableInputs.forEach(input => {
        input.addEventListener('input', updateSyllablePreview);
    });

    updateSyllablePreview();
});

// ===== ALTERNAR MODO PROFESSOR =====
function toggleTeacherMode() {
    if (isTeacherMode) {
        isTeacherMode = false;
        document.querySelector('.app-container').classList.remove('teacher-mode');
    } else {
        document.getElementById('passwordModal').style.display = 'flex';
    }
}

// ===== AUTENTICAÇÃO DO PROFESSOR =====
async function checkTeacherPassword() {
    const senha = document.getElementById('teacherPassword').value;

    if (! senha) {
        alert('Por favor, digite a senha! ');
        return;
    }

    try {
        const result = await api.verificarSenha(senha);
        if (result.success) {
            isTeacherMode = true;
            document.querySelector('.app-container').classList.add('teacher-mode');
            document. getElementById('passwordModal').style.display = 'none';
            await loadWords();
            displayWordsGrid();
            loadStatistics();
            alert('✅ Modo professor ativado! ');
        } else {
            alert('❌ Senha incorreta!');
        }
    } catch (error) {
        console.error('Erro na autenticação:', error);

        // Fallback para senha padrão local
        if (senha === '1234') {
            isTeacherMode = true;
            document.querySelector('.app-container').classList.add('teacher-mode');
            document.getElementById('passwordModal').style.display = 'none';
            await loadWords();
            displayWordsGrid();
            alert('✅ Modo professor ativado!  (senha local)');
        } else {
            alert('❌ Senha incorreta!');
        }
    }

    document.getElementById('teacherPassword').value = '';
}

// ===== ALTERNAR ABAS DO PROFESSOR =====
function switchTab(tabName) {
    document.querySelectorAll('.teacher-tab').forEach(tab => {
        tab.classList.remove('active');
    });
    document.querySelectorAll('.teacher-tab-content').forEach(content => {
        content.classList.remove('active');
    });

    const tabIndex = { 'add': 1, 'bank': 2, 'stats': 3 };
    document.querySelector(`.teacher-tab:nth-child(${tabIndex[tabName]})`).classList.add('active');
    document.getElementById('tab-' + tabName).classList.add('active');

    if (tabName === 'bank') {
        displayWordsGrid();
    } else if (tabName === 'stats') {
        loadStatistics();
    }
}

// ===== SALVAR PALAVRA NO BANCO =====
async function saveWord() {
    const palavra = document.getElementById('newWord').value.trim().toUpperCase();
    const categoria = document.getElementById('newCategory').value;
    const fase = parseInt(document.getElementById('newPhase').value);
    const imagePreview = document.getElementById('previewImg');

    if (!palavra) {
        alert('Por favor, digite uma palavra!');
        return;
    }

    // Coletar sílabas
    const syllableInputs = document.querySelectorAll('#syllableInputs .syllable-input');
    const silabas = Array.from(syllableInputs)
        .map(input => input.value.trim().toUpperCase())
        .filter(s => s);

    if (silabas. length === 0) {
        alert('Por favor, adicione pelo menos uma sílaba! ');
        return;
    }

    const wordData = {
        palavra: palavra,
        categoria: categoria,
        fase: fase,
        silabas: silabas,
        imagem_url: '',
        imagem_base64: imagePreview.src || ''
    };

    try {
        if (editingWordId) {
            wordData.id = editingWordId;
            await api.updatePalavra(wordData);
            alert('✅ Palavra atualizada com sucesso!');
        } else {
            await api. createPalavra(wordData);
            alert('✅ Palavra salva com sucesso!');
        }

        await loadWords();
        clearForm();
        editingWordId = null;
        switchTab('bank');
    } catch (error) {
        console.error('Erro ao salvar palavra:', error);
        alert('❌ Erro ao salvar palavra. Verifique a conexão com o banco.');
    }
}

// ===== DELETAR PALAVRA =====
async function deleteWord(id) {
    if (!confirm('Tem certeza que deseja excluir esta palavra?')) {
        return;
    }

    try {
        await api.deletePalavra(id);
        alert('✅ Palavra excluída com sucesso!');
        await loadWords();
    } catch (error) {
        console.error('Erro ao deletar palavra:', error);
        alert('❌ Erro ao deletar palavra.');
    }
}

// ===== EDITAR PALAVRA =====
function editWord(id) {
    const word = wordsList.find(w => w.id === id);
    if (!word) return;

    editingWordId = id;

    document.getElementById('newWord').value = word.palavra;
    document.getElementById('newCategory').value = word.categoria;
    document.getElementById('newPhase').value = word.fase;

    // Configurar sílabas
    const syllableContainer = document.getElementById('syllableInputs');
    syllableContainer. innerHTML = '';

    word.silabas.forEach((sil, index) => {
        if (index > 0) {
            syllableContainer.innerHTML += '<span class="syllable-input-separator">-</span>';
        }
        syllableContainer.innerHTML += `<input type="text" class="syllable-input" maxlength="4" value="${sil}">`;
    });

    // Event listeners para novos inputs
    syllableContainer.querySelectorAll('.syllable-input').forEach(input => {
        input.addEventListener('input', updateSyllablePreview);
    });

    // Imagem
    if (word.imagem_base64) {
        document.getElementById('previewImg').src = word.imagem_base64;
        document.getElementById('imagePreview').style.display = 'block';
    }

    updateSyllablePreview();
    switchTab('add');

    alert('✏️ Editando palavra.  Faça as alterações e clique em Salvar.');
}

// ===== USAR PALAVRA NO JOGO =====
function useWord(id) {
    const word = wordsList.find(w => w.id === id);
    if (!word) return;

    currentWord = word;
    selectPhase(word.fase);
    toggleTeacherMode(); // Sai do modo professor
    loadCurrentWord();
}

// ===== EXIBIR PALAVRAS NO GRID =====
function displayWordsGrid() {
    const grid = document.getElementById('wordsGrid');
    if (!grid) return;

    if (wordsList.length === 0) {
        grid.innerHTML = '<p style="text-align: center; color: #3399ff; padding: 20px;">Nenhuma palavra cadastrada ainda.</p>';
        return;
    }

    grid.innerHTML = wordsList.map(word => `
        <div class="word-card">
            <div class="word-actions">
                <button class="word-action-btn edit-btn" onclick="editWord(${word.id})" title="Editar">
                    <i class="fas fa-edit"></i>
                </button>
                <button class="word-action-btn delete-btn" onclick="deleteWord(${word.id})" title="Excluir">
                    <i class="fas fa-trash"></i>
                </button>
            </div>
            ${word.imagem_base64 ? `<img src="${word.imagem_base64}" alt="${word.palavra}">` : '<div style="height: 90px; background:  #e6f2ff; display: flex; align-items: center; justify-content: center; border-radius: 8px; margin-bottom: 10px;"><i class="fas fa-image" style="font-size: 2rem; color: #99ccff;"></i></div>'}
            <div class="word">${word.palavra}</div>
            <div class="syllables">${word.silabas ?  word.silabas.join('-') : word.silabas_texto || ''}</div>
            <div class="category">${word.categoria}</div>
            <button class="use-btn" onclick="useWord(${word.id})">
                <i class="fas fa-play"></i> Usar no jogo
            </button>
        </div>
    `).join('');
}

// ===== FILTRAR PALAVRAS =====
function filterWords() {
    const searchTerm = document.getElementById('searchBox').value.toLowerCase();
    const category = document.getElementById('filterCategory').value;

    const filtered = wordsList.filter(word => {
        const matchesSearch = word.palavra.toLowerCase().includes(searchTerm);
        const matchesCategory = ! category || word.categoria === category;
        return matchesSearch && matchesCategory;
    });

    const grid = document.getElementById('wordsGrid');
    if (filtered.length === 0) {
        grid.innerHTML = '<p style="text-align: center; color: #3399ff; padding:  20px;">Nenhuma palavra encontrada.</p>';
        return;
    }

    grid.innerHTML = filtered.map(word => `
        <div class="word-card">
            <div class="word-actions">
                <button class="word-action-btn edit-btn" onclick="editWord(${word.id})" title="Editar">
                    <i class="fas fa-edit"></i>
                </button>
                <button class="word-action-btn delete-btn" onclick="deleteWord(${word. id})" title="Excluir">
                    <i class="fas fa-trash"></i>
                </button>
            </div>
            ${word.imagem_base64 ? `<img src="${word.imagem_base64}" alt="${word.palavra}">` : '<div style="height: 90px; background:  #e6f2ff; display: flex; align-items: center; justify-content: center; border-radius: 8px; margin-bottom: 10px;"><i class="fas fa-image" style="font-size: 2rem; color: #99ccff;"></i></div>'}
            <div class="word">${word.palavra}</div>
            <div class="syllables">${word.silabas ? word. silabas.join('-') : word.silabas_texto || ''}</div>
            <div class="category">${word.categoria}</div>
            <button class="use-btn" onclick="useWord(${word.id})">
                <i class="fas fa-play"></i> Usar no jogo
            </button>
        </div>
    `).join('');
}

// ===== CARREGAR ESTATÍSTICAS =====
async function loadStatistics() {
    const statsContent = document.getElementById('statsContent');
    if (!statsContent) return;

    try {
        const estatisticas = await api.getEstatisticas();

        if (estatisticas.length === 0) {
            statsContent. innerHTML = '<p style="text-align: center; color: #3399ff;">Nenhuma estatística disponível ainda.</p>';
            return;
        }

        let html = '<div style="display: flex; flex-wrap: wrap; gap: 15px; justify-content: center;">';

        estatisticas.forEach(stat => {
            const total = parseInt(stat.total_tentativas) || 0;
            const acertos = parseInt(stat.total_acertos) || 0;
            const erros = parseInt(stat.total_erros) || 0;
            const taxa = total > 0 ? ((acertos / total) * 100).toFixed(1) : 0;

            html += `
                <div style="background: #f0f9ff; padding: 15px; border-radius: 12px; border: 2px solid #b3e0ff; min-width: 200px;">
                    <h4 style="color: #0066cc; margin-bottom: 10px;">Fase ${stat.fase} - ${stat.data}</h4>
                    <div style="display: flex; justify-content: space-around; margin-top: 10px;">
                        <div style="text-align:  center;">
                            <div style="font-size: 1.5rem; color: #00cc66; font-weight: 800;">${acertos}</div>
                            <div style="font-size: 0.8rem; color: #3399ff;">Acertos</div>
                        </div>
                        <div style="text-align: center;">
                            <div style="font-size: 1.5rem; color: #ff6666; font-weight: 800;">${erros}</div>
                            <div style="font-size: 0.8rem; color: #3399ff;">Erros</div>
                        </div>
                        <div style="text-align: center;">
                            <div style="font-size: 1.5rem; color: #0066cc; font-weight: 800;">${taxa}%</div>
                            <div style="font-size: 0.8rem; color: #3399ff;">Taxa</div>
                        </div>
                    </div>
                </div>
            `;
        });

        html += '</div>';
        statsContent.innerHTML = html;

    } catch (error) {
        console.error('Erro ao carregar estatísticas:', error);
        statsContent.innerHTML = '<p class="error-message">Erro ao carregar estatísticas. </p>';
    }
}

// ===== PREVIEW DE IMAGEM =====
function previewImage(event) {
    const file = event.target.files[0];
    if (! file) return;

    const reader = new FileReader();
    reader.onload = function(e) {
        document.getElementById('previewImg').src = e.target.result;
        document.getElementById('imagePreview').style.display = 'block';
    };
    reader. readAsDataURL(file);
}

// ===== ADICIONAR INPUT DE SÍLABA =====
function addSyllableInput() {
    const container = document.getElementById('syllableInputs');
    const currentInputs = container.querySelectorAll('.syllable-input').length;

    if (currentInputs >= 8) {
        alert('Máximo de 8 sílabas atingido!');
        return;
    }

    container.innerHTML += '<span class="syllable-input-separator">-</span>';
    const newInput = document.createElement('input');
    newInput.type = 'text';
    newInput.className = 'syllable-input';
    newInput.maxLength = 4;
    newInput.placeholder = 'BA';
    newInput.addEventListener('input', updateSyllablePreview);
    container.appendChild(newInput);

    updateSyllablePreview();
}

// ===== REMOVER INPUT DE SÍLABA =====
function removeSyllableInput() {
    const container = document. getElementById('syllableInputs');
    const inputs = container.querySelectorAll('.syllable-input');

    if (inputs.length <= 1) {
        alert('Deve haver pelo menos uma sílaba!');
        return;
    }

    const lastInput = inputs[inputs.length - 1];
    const lastSeparator = container.querySelector('.syllable-input-separator:last-of-type');

    if (lastSeparator) lastSeparator.remove();
    lastInput.remove();

    updateSyllablePreview();
}

// ===== ATUALIZAR PREVIEW DA PALAVRA =====
function updateSyllablePreview() {
    const inputs = document.querySelectorAll('#syllableInputs .syllable-input');
    const syllables = Array.from(inputs)
        .map(input => input. value.trim().toUpperCase())
        .filter(s => s);

    const preview = syllables.join('-') || 'BA-NA-NA';
    const previewElement = document.getElementById('previewWord');
    if (previewElement) {
        previewElement.textContent = preview;
    }

    // Atualizar campo de palavra
    const wordInput = document.getElementById('newWord');
    if (wordInput && syllables.length > 0 && ! wordInput.value) {
        wordInput.value = syllables.join('');
    }
}

// ===== LIMPAR FORMULÁRIO =====
function clearForm() {
    document.getElementById('newWord').value = '';
    document.getElementById('newCategory').value = 'Frutas';
    document.getElementById('newPhase').value = '1';
    document.getElementById('imageUpload').value = '';
    document.getElementById('imagePreview').style.display = 'none';
    document.getElementById('previewImg').src = '';

    const syllableContainer = document.getElementById('syllableInputs');
    syllableContainer. innerHTML = `
        <input type="text" class="syllable-input" maxlength="4" placeholder="SÍ">
        <span class="syllable-input-separator">-</span>
        <input type="text" class="syllable-input" maxlength="4" placeholder="LA">
        <span class="syllable-input-separator">-</span>
        <input type="text" class="syllable-input" maxlength="4" placeholder="BA">
    `;

    syllableContainer.querySelectorAll('.syllable-input').forEach(input => {
        input.addEventListener('input', updateSyllablePreview);
    });

    updateSyllablePreview();
    editingWordId = null;
}