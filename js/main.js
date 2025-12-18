// ============================================
// SISTEMA DE CONSCIÊNCIA FONOLÓGICA - MAIN.JS
// Versão Final Corrigida (Auth Fallback + Null Check + PHP Integration)
// ============================================

// VARIÁVEIS GLOBAIS
let wordBank = [];
let currentWord = null;
let currentPhase = 1;

// Variáveis de Jogo
let selectedSyllables = 0;
let attemptsCount = 0;
const MAX_ATTEMPTS = 3;
let gameCompleted = false;

// Estatísticas da Sessão
let sessionStats = { correct: 0, attempts: 0, total: 0 };
let sessaoId = localStorage.getItem('sessao_id') || 'sess_' + Date.now();
localStorage.setItem('sessao_id', sessaoId);

// Variáveis do Editor (Professor)
let editingWordId = null;
let currentImageBase64 = null;
let syllableInputs = ['', '']; // Mínimo 2 sílabas

// ============================================
// INICIALIZAÇÃO
// ============================================

document.addEventListener('DOMContentLoaded', async function() {
    // 1. Carregar Palavras da API
    await loadWordsFromApi();

    // 2. Configurar Eventos
    setupEventListeners();
    setupTeacherArea();

    // 3. Inicializar Interface
    updatePhaseDisplay();

    // Auto-load se houver palavras
    if (wordBank.length > 0) {
        loadRandomWord();
    }
});

// ============================================
// INTEGRAÇÃO API (Dados)
// ============================================

async function loadWordsFromApi() {
    try {
        const words = await api.getPalavras();
        // Converter formato PHP para formato App
        wordBank = words.map(w => ({
            id: w.id,
            word: w.palavra,
            category: w.categoria,
            syllables: w.silabas, // Array vindo do PHP
            image: w.imagem_base64 || w.imagem_url,
            phase: w.fase
        }));

        const countEl = document.getElementById('totalWordsCount');
        if(countEl) countEl.textContent = wordBank.length;

        updateWordsGrid();
    } catch (error) {
        console.error("Erro API ao carregar palavras:", error);
    }
}

// ============================================
// LÓGICA DE INTERFACE E FASES
// ============================================

function updatePhaseDisplay() {
    // UI dos botões
    document.querySelectorAll('.phase-btn').forEach(btn => btn.classList.remove('active'));
    const activeBtn = document.querySelector(`.phase-btn[data-phase="${currentPhase}"]`);
    if(activeBtn) activeBtn.classList.add('active');

    // Descrições
    const descriptions = {
        1: "Clique nos quadrados para marcar quantas sílabas tem a palavra da imagem.",
        2: "Escreva cada letra da palavra nos espaços em branco abaixo.",
        3: "Escreva a palavra completa no campo abaixo."
    };

    const descElement = document.getElementById('phase-description');
    if(descElement) {
        descElement.innerHTML = `<i class="fas fa-info-circle"></i> ${descriptions[currentPhase]}`;
    }

    // Alternar áreas
    ['phase1-area', 'phase2-area', 'phase3-area'].forEach(id => {
        const el = document.getElementById(id);
        if(el) el.style.display = 'none';
    });

    const currentArea = document.getElementById(`phase${currentPhase}-area`);
    if(currentArea) currentArea.style.display = 'block';

    // Se já tem palavra carregada, reseta o estado visual para a nova fase
    if (currentWord) resetForCurrentPhase();
}

function changePhase(phase) {
    currentPhase = phase;
    updatePhaseDisplay();
}

// ============================================
// LÓGICA DO JOGO
// ============================================

function loadRandomWord() {
    if (wordBank.length === 0) return;

    // Resetar tentativas
    attemptsCount = 0;
    gameCompleted = false;
    hideRetryButton();

    const randomIndex = Math.floor(Math.random() * wordBank.length);
    loadWord(wordBank[randomIndex]);
}

function loadWord(word) {
    if (!word) return;

    currentWord = word;
    gameCompleted = false;
    attemptsCount = 0;

    // Imagem: Verificação de segurança para evitar erro 404 (null)
    const img = document.getElementById('word-image');
    const placeholder = document.getElementById('image-placeholder');

    // Verifica se existe imagem válida (não nula, não vazia e não string "null")
    if (word.image && word.image !== "null" && word.image.trim() !== "") {
        img.src = word.image;
        img.style.display = 'block';
        if(placeholder) placeholder.style.display = 'none';
    } else {
        // Se não tiver imagem, esconde a tag img e mostra o placeholder
        img.style.display = 'none';
        img.src = ""; // Limpa o src para não buscar lixo
        if(placeholder) {
            placeholder.style.display = 'block';
            placeholder.innerHTML = '<i class="fas fa-image"></i><p>'+word.word+'</p>';
        }
    }

    resetForCurrentPhase();

    // Configurações Específicas por Fase
    if (currentPhase === 2) setupPhonemeInputs();
    if (currentPhase === 3) {
        const hintText = document.getElementById('hint-text');
        if(hintText) hintText.innerHTML = `Dica: A palavra tem <span id="hint-syllable-count">${word.syllables.length}</span> sílaba(s)`;

        const hintBtn = document.getElementById('hint-button');
        if(hintBtn) hintBtn.disabled = false;
    }

    hideRetryButton();
}

function resetForCurrentPhase() {
    const feedback = document.getElementById('feedback');
    if(feedback) {
        feedback.style.display = 'none';
        feedback.className = 'feedback';
    }

    // Fase 1
    selectedSyllables = 0;
    createSyllableBoxes();

    // Fase 2
    if (currentPhase === 2) {
        const inputs = document.querySelectorAll('.phoneme-input');
        inputs.forEach(i => {
            i.value = '';
            i.className = 'phoneme-input';
        });
        if(inputs.length > 0) inputs[0].focus();
    }

    // Fase 3
    const wInput = document.getElementById('word-input');
    if(wInput) {
        wInput.value = '';
        wInput.className = 'word-input';
        wInput.classList.remove('correct', 'incorrect');
    }
}

// LÓGICA FASE 1: QUADRADINHOS
function createSyllableBoxes() {
    const grid = document.getElementById('syllable-grid');
    if(!grid) return;

    grid.innerHTML = '';
    // Criar sempre 5 caixas para o aluno adivinhar
    for (let i = 0; i < 5; i++) {
        const box = document.createElement('div');
        box.className = 'syllable-box';
        box.innerHTML = '<div class="syllable-dot"></div>';

        box.onclick = function() {
            if (gameCompleted || currentPhase !== 1) return;

            if (this.classList.contains('selected')) {
                this.classList.remove('selected');
                selectedSyllables--;
            } else if (selectedSyllables < 5) {
                this.classList.add('selected');
                selectedSyllables++;
            }
        };
        grid.appendChild(box);
    }
}

// LÓGICA FASE 2: FONEMAS (DIGITAÇÃO INTELIGENTE)
function setupPhonemeInputs() {
    const container = document.getElementById('phoneme-inputs');
    if(!container) return;

    container.innerHTML = '';
    const allInputs = [];

    currentWord.syllables.forEach((syllable, idx) => {
        const group = document.createElement('div');
        group.style.cssText = "display:flex; gap:6px; margin:0 5px;";

        syllable.split('').forEach(letter => {
            const input = document.createElement('input');
            input.type = 'text';
            input.className = 'phoneme-input';
            input.maxLength = 1;
            input.dataset.correct = letter.toUpperCase();

            // Eventos de Digitação
            input.addEventListener('input', function() {
                this.value = this.value.toUpperCase();
                if (this.value) {
                    const next = allInputs[allInputs.indexOf(this) + 1];
                    if (next) next.focus();
                }
            });

            input.addEventListener('keydown', function(e) {
                if (e.key === 'Backspace' && !this.value) {
                    const prev = allInputs[allInputs.indexOf(this) - 1];
                    if (prev) prev.focus();
                }
            });

            allInputs.push(input);
            group.appendChild(input);
        });

        container.appendChild(group);

        // Separador
        if (idx < currentWord.syllables.length - 1) {
            const sep = document.createElement('span');
            sep.innerHTML = '|';
            sep.style.cssText = "font-size:1.8rem; font-weight:bold; color:#ff9900; margin:0 5px;";
            container.appendChild(sep);
        }
    });

    const hint = document.getElementById('phoneme-hint');
    if(hint) hint.textContent = `A palavra tem ${currentWord.syllables.length} sílaba(s)`;
}

// ============================================
// VERIFICAÇÃO E FEEDBACK
// ============================================

async function checkAnswer() {
    if (!currentWord) return;
    if (gameCompleted) return;

    attemptsCount++;
    sessionStats.attempts++;

    let isCorrect = false;

    // Validação
    if (currentPhase === 1) {
        isCorrect = (selectedSyllables === currentWord.syllables.length);
    } else if (currentPhase === 2) {
        const inputs = document.querySelectorAll('.phoneme-input');
        let allOk = true;
        inputs.forEach(inp => {
            if (inp.value !== inp.dataset.correct) {
                inp.classList.add('incorrect');
                inp.classList.remove('correct');
                allOk = false;
            } else {
                inp.classList.add('correct');
                inp.classList.remove('incorrect');
            }
        });
        isCorrect = allOk;
    } else if (currentPhase === 3) {
        const inp = document.getElementById('word-input');
        const val = inp.value.trim().toUpperCase();
        isCorrect = (val === currentWord.word.toUpperCase());
        inp.className = isCorrect ? 'word-input correct' : 'word-input incorrect';
    }

    const feedback = document.getElementById('feedback');
    const formattedWord = currentWord.syllables.join(' - ');

    if (isCorrect) {
        // ACERTOU
        gameCompleted = true;
        feedback.className = 'feedback success pulse';
        feedback.style.display = 'block';
        feedback.innerHTML = `
            <i class="fas fa-trophy" style="font-size: 2.5rem; margin-bottom:10px;"></i><br>
            <div class="word-result">${formattedWord}</div>
            <p><strong>Parabéns! Você acertou!</strong></p>
        `;
        playSuccessSound();
        hideRetryButton();

        // Salvar Stats
        sessionStats.correct++;
        updateStatsDisplay();
        try {
            await api.saveEstatistica({
                sessao_id: sessaoId,
                palavra_id: currentWord.id,
                fase: currentPhase,
                acertos: 1, erros: 0, tentativas: attemptsCount, tempo_resposta: 0
            });
        } catch(e) { console.log("Stats API error (non-blocking)", e); }

    } else {
        // ERROU
        playErrorSound();
        feedback.style.display = 'block';

        if (attemptsCount >= MAX_ATTEMPTS) {
            // ESGOTOU TENTATIVAS
            gameCompleted = true;
            feedback.className = 'feedback error';
            feedback.innerHTML = `
                <i class="fas fa-lightbulb" style="font-size: 2.5rem; margin-bottom:10px;"></i><br>
                <div class="word-result">${formattedWord}</div>
                <p>A resposta correta é: <strong>${currentWord.word}</strong></p>
                <p>Vamos para a próxima!</p>
            `;
            hideRetryButton();

            try {
                await api.saveEstatistica({
                    sessao_id: sessaoId,
                    palavra_id: currentWord.id,
                    fase: currentPhase,
                    acertos: 0, erros: 1, tentativas: attemptsCount, tempo_resposta: 0
                });
            } catch(e) {}

        } else {
            // TENTE NOVAMENTE
            feedback.className = 'feedback error shake';
            feedback.innerHTML = `
                <i class="fas fa-redo" style="font-size: 2.5rem; margin-bottom:10px;"></i><br>
                <p><strong>Ops! Tente novamente.</strong></p>
                <p>Tentativa ${attemptsCount} de ${MAX_ATTEMPTS}</p>
            `;
            showRetryButton();
        }
    }
}

// CONTROLE DE BOTÕES (REFAZER)
function showRetryButton() {
    const retryBtn = document.getElementById('retry-btn');
    if(retryBtn) retryBtn.style.display = 'flex';

    const checkBtn = document.getElementById('check-btn');
    if(checkBtn) checkBtn.style.display = 'none';

    const nextBtn = document.getElementById('next-btn');
    if(nextBtn) nextBtn.style.display = 'none';
}

function hideRetryButton() {
    const retryBtn = document.getElementById('retry-btn');
    if(retryBtn) retryBtn.style.display = 'none';

    const checkBtn = document.getElementById('check-btn');
    if(checkBtn) checkBtn.style.display = 'flex';

    const nextBtn = document.getElementById('next-btn');
    if(nextBtn) nextBtn.style.display = 'flex';

    // Se completou, esconde o conferir também
    if(gameCompleted && checkBtn) {
        checkBtn.style.display = 'none';
    }
}

// Ação do Botão Refazer
const retryBtn = document.getElementById('retry-btn');
if(retryBtn) {
    retryBtn.onclick = function() {
        const feedback = document.getElementById('feedback');
        if(feedback) feedback.style.display = 'none';

        // Limpar erros visuais (Fase 2 e 3)
        if(currentPhase === 2) {
            document.querySelectorAll('.phoneme-input.incorrect').forEach(i => {
                i.value = '';
                i.classList.remove('incorrect');
            });
            const empty = document.querySelector('.phoneme-input:not(.correct)');
            if(empty) empty.focus();
        }
        if(currentPhase === 3) {
            const wordInput = document.getElementById('word-input');
            if(wordInput) {
                wordInput.classList.remove('incorrect');
                wordInput.value = '';
                wordInput.focus();
            }
        }

        hideRetryButton();
    };
}

// ============================================
// ÁREA DO PROFESSOR
// ============================================

function setupTeacherArea() {
    // 1. Senha - Fallback Logic
    const accessBtn = document.getElementById('teacherAccessBtn');
    if(accessBtn) accessBtn.onclick = () => {
        const modal = document.getElementById('passwordModal');
        if(modal) modal.style.display = 'flex';
    };

    const cancelBtn = document.getElementById('passwordCancel');
    if(cancelBtn) cancelBtn.onclick = () => {
        const modal = document.getElementById('passwordModal');
        if(modal) modal.style.display = 'none';
    };

    const submitBtn = document.getElementById('passwordSubmit');
    if(submitBtn) {
        submitBtn.onclick = async () => {
            const pwdInput = document.getElementById('passwordInput');
            const pwd = pwdInput.value;
            let authenticated = false;

            // Tenta validar na API
            try {
                const res = await api.verificarSenha(pwd);
                if (res.success) authenticated = true;
            } catch (e) {
                console.log("Senha da API falhou ou erro 401, tentando fallback...");
            }

            // Fallback (senha de emergência)
            if (!authenticated && pwd === 'professor123') {
                authenticated = true;
                console.log("Autenticado via fallback local");
            }

            if (authenticated) {
                document.body.classList.add('teacher-mode');
                const modal = document.getElementById('passwordModal');
                if(modal) modal.style.display = 'none';
                clearTeacherForm();
            } else {
                alert("Senha incorreta!");
            }
        };
    }

    // 2. Abas
    document.querySelectorAll('.teacher-tab').forEach(tab => {
        if(tab.id === 'exitTeacherBtn') return;
        tab.onclick = function() {
            document.querySelectorAll('.teacher-tab').forEach(t => t.classList.remove('active'));
            document.querySelectorAll('.teacher-tab-content').forEach(c => c.classList.remove('active'));
            this.classList.add('active');
            const target = document.getElementById('teacher-' + this.dataset.tab);
            if(target) target.classList.add('active');
        };
    });

    const exitBtn = document.getElementById('exitTeacherBtn');
    if(exitBtn) exitBtn.onclick = () => document.body.classList.remove('teacher-mode');

    // 3. Editor de Sílabas
    const addSylBtn = document.getElementById('addSyllableBtn');
    if(addSylBtn) addSylBtn.onclick = () => {
        if(syllableInputs.length < 6) {
            syllableInputs.push('');
            renderSyllableInputs();
        }
    };

    const remSylBtn = document.getElementById('removeSyllableBtn');
    if(remSylBtn) remSylBtn.onclick = () => {
        if(syllableInputs.length > 1) {
            syllableInputs.pop();
            renderSyllableInputs();
        }
    };

    // 4. Upload Imagem
    const uploadArea = document.getElementById('uploadArea');
    if(uploadArea) {
        uploadArea.onclick = () => {
            const fileInput = document.getElementById('teacher-image-input');
            if(fileInput) fileInput.click();
        };
    }

    const imgInput = document.getElementById('teacher-image-input');
    if(imgInput) {
        imgInput.onchange = (e) => {
            const file = e.target.files[0];
            if(!file) return;
            const reader = new FileReader();
            reader.onload = (ev) => {
                currentImageBase64 = ev.target.result;
                const prevImg = document.getElementById('teacher-preview-img');
                if(prevImg) prevImg.src = currentImageBase64;

                const prevContainer = document.getElementById('imagePreview');
                if(prevContainer) prevContainer.style.display = 'block';

                // Auto-nomear se vazio
                const nameInput = document.getElementById('teacher-word');
                if(nameInput && !nameInput.value) {
                    nameInput.value = file.name.split('.')[0].toUpperCase();
                    updateWordPreview();
                }
            };
            reader.readAsDataURL(file);
        };
    }

    // 5. Salvar Palavra
    const saveBtn = document.getElementById('teacher-save-btn');
    if(saveBtn) {
        saveBtn.onclick = async () => {
            const wordInput = document.getElementById('teacher-word');
            const catInput = document.getElementById('teacher-category');

            const word = wordInput.value.trim().toUpperCase();
            const cat = catInput.value;

            // Coletar sílabas dos inputs
            syllableInputs = Array.from(document.querySelectorAll('.syllable-input')).map(i => i.value.toUpperCase()).filter(v=>v);

            if(!word || syllableInputs.length === 0 || !currentImageBase64) {
                alert("Preencha todos os campos e selecione uma imagem!");
                return;
            }

            const payload = {
                palavra: word,
                categoria: cat,
                fase: 1,
                silabas: syllableInputs,
                imagem_base64: currentImageBase64,
                imagem_url: ''
            };

            if(editingWordId) payload.id = editingWordId;

            try {
                if(editingWordId) await api.updatePalavra(payload);
                else await api.createPalavra(payload);

                showStatus("Salvo com sucesso!", "success");
                clearTeacherForm();
                loadWordsFromApi();
            } catch(e) {
                console.error(e);
                showStatus("Erro ao salvar. Verifique o console.", "error");
            }
        };
    }

    // 6. Limpar
    const clearBtn = document.getElementById('teacher-clear-btn');
    if(clearBtn) clearBtn.onclick = clearTeacherForm;

    // 7. GERENCIAR
    const exportBtn = document.getElementById('exportDataBtn');
    if(exportBtn) exportBtn.onclick = exportData;

    const importBtn = document.getElementById('importDataBtn');
    if(importBtn) importBtn.onclick = () => {
        const fInput = document.getElementById('importFileInput');
        if(fInput) fInput.click();
    };

    const importFile = document.getElementById('importFileInput');
    if(importFile) importFile.onchange = importData;

    // Inicializar editor
    renderSyllableInputs();
}

// Renderizar inputs de sílabas dinamicamente
function renderSyllableInputs() {
    const container = document.getElementById('syllable-inputs');
    if(!container) return;

    container.innerHTML = '';

    syllableInputs.forEach((val, idx) => {
        const input = document.createElement('input');
        input.className = 'syllable-input';
        input.value = val;
        input.maxLength = 4;
        input.oninput = (e) => {
            syllableInputs[idx] = e.target.value.toUpperCase();
            updateWordPreview();
        };
        container.appendChild(input);

        if(idx < syllableInputs.length - 1) {
            const sep = document.createElement('span');
            sep.className = 'syllable-input-separator';
            sep.textContent = '-';
            container.appendChild(sep);
        }
    });
    updateWordPreview();
}

function updateWordPreview() {
    const wInput = document.getElementById('teacher-word');
    if(!wInput) return;

    const w = wInput.value.toUpperCase();

    const prevWord = document.getElementById('previewWord');
    if(prevWord) prevWord.textContent = syllableInputs.join('-');

    const prevSylCount = document.getElementById('previewSyllableCount');
    if(prevSylCount) prevSylCount.textContent = syllableInputs.filter(x=>x).length;

    const prevLetCount = document.getElementById('previewLetterCount');
    if(prevLetCount) prevLetCount.textContent = w.length;
}

function clearTeacherForm() {
    editingWordId = null;
    const wInput = document.getElementById('teacher-word');
    if(wInput) wInput.value = '';

    const cInput = document.getElementById('teacher-category');
    if(cInput) cInput.value = '';

    const prevContainer = document.getElementById('imagePreview');
    if(prevContainer) prevContainer.style.display = 'none';

    currentImageBase64 = null;
    syllableInputs = ['', ''];
    renderSyllableInputs();
}

function updateWordsGrid() {
    const grid = document.getElementById('wordsGrid');
    if(!grid) return;
    grid.innerHTML = '';

    // Ordenar por ID desc
    const sorted = [...wordBank].sort((a,b) => b.id - a.id);

    sorted.forEach(w => {
        const div = document.createElement('div');
        div.className = 'word-card';

        // CORREÇÃO: Verifica se existe imagem válida
        let imgHtml = '';
        if(w.image && w.image !== "null" && w.image.trim() !== "") {
            // Tenta carregar imagem, com fallback se falhar
            imgHtml = `<img src="${w.image}" onerror="this.src='data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIxMDAiIGhlaWdodD0iMTAwIj48cmVjdCB3aWR0aD0iMTAwJSIgaGVpZ2h0PSIxMDAlIiBmaWxsPSIjZWVlIi8+PHRleHQgeD0iNTAlIiB5PSI1MCUiIGRvbWluYW50LWJhc2VsaW5lPSJtaWRkbGUiIHRleHQtYW5jaG9yPSJtaWRkbGUiIGZpbGw9IiM5OTkiPkltZyBFcnJvcjwvdGV4dD48L3N2Zz4='">`;
        } else {
            // Placeholder se não tiver imagem
            imgHtml = `<div style="height:90px; background:#eee; display:flex; align-items:center; justify-content:center; border-radius:8px; margin-bottom:10px; color:#999;"><i class="fas fa-image fa-2x"></i></div>`;
        }

        div.innerHTML = `
            ${imgHtml}
            <div class="word-actions">
                <button class="word-action-btn edit-btn" onclick="editWord(${w.id})"><i class="fas fa-edit"></i></button>
                <button class="word-action-btn delete-btn" onclick="deleteWord(${w.id})"><i class="fas fa-trash"></i></button>
            </div>
            <div class="word">${w.word}</div>
            <div class="syllables">${w.syllables.join('-')}</div>
            <div class="category">${w.category}</div>
            <button class="use-btn" onclick="playWordNow(${w.id})"><i class="fas fa-play"></i> Jogar</button>
        `;
        grid.appendChild(div);
    });
}

// Funções Globais (acessíveis via HTML onclick)
window.editWord = function(id) {
    const w = wordBank.find(x => x.id === id);
    if(!w) return;

    editingWordId = id;
    const wInput = document.getElementById('teacher-word');
    if(wInput) wInput.value = w.word;

    const cInput = document.getElementById('teacher-category');
    if(cInput) cInput.value = w.category;

    currentImageBase64 = w.image;

    const prevImg = document.getElementById('teacher-preview-img');
    if(prevImg) prevImg.src = w.image;

    const prevContainer = document.getElementById('imagePreview');
    if(prevContainer) prevContainer.style.display = 'block';

    syllableInputs = [...w.syllables];
    renderSyllableInputs();

    const addTab = document.querySelector('.teacher-tab[data-tab="add"]');
    if(addTab) addTab.click();
};

window.deleteWord = async function(id) {
    if(confirm("Excluir esta palavra?")) {
        await api.deletePalavra(id);
        loadWordsFromApi();
    }
};

window.playWordNow = function(id) {
    const w = wordBank.find(x => x.id === id);
    if(w) {
        document.body.classList.remove('teacher-mode');
        loadWord(w);
    }
};

// ============================================
// EXPORTAR / IMPORTAR
// ============================================

function exportData() {
    const dataStr = JSON.stringify(wordBank, null, 2);
    const blob = new Blob([dataStr], {type: "application/json"});
    const url = URL.createObjectURL(blob);

    const a = document.createElement('a');
    a.href = url;
    a.download = `backup_palavras_${new Date().toISOString().slice(0,10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
}

async function importData(event) {
    const file = event.target.files[0];
    if(!file) return;

    const reader = new FileReader();
    reader.onload = async (e) => {
        try {
            const json = JSON.parse(e.target.result);
            if(!Array.isArray(json)) throw new Error("Formato inválido");

            if(confirm(`Importar ${json.length} palavras?`)) {
                let count = 0;
                for(let w of json) {
                    const payload = {
                        palavra: w.word || w.palavra,
                        categoria: w.category || w.categoria || "Geral",
                        fase: 1,
                        silabas: w.syllables || w.silabas,
                        imagem_base64: w.image || w.imagem_base64,
                        imagem_url: ''
                    };
                    await api.createPalavra(payload);
                    count++;
                }
                alert(`${count} palavras importadas!`);
                loadWordsFromApi();
            }
        } catch(err) {
            alert("Erro ao ler arquivo JSON.");
        }
    };
    reader.readAsText(file);
    event.target.value = ''; // Reset input
}

// ============================================
// AUXILIARES
// ============================================

function setupEventListeners() {
    // Botão Checar
    const checkBtn = document.getElementById('check-btn');
    if(checkBtn) checkBtn.onclick = checkAnswer;

    const nextBtn = document.getElementById('next-btn');
    if(nextBtn) nextBtn.onclick = loadRandomWord;

    // Fases
    document.querySelectorAll('.phase-btn').forEach(btn => {
        btn.onclick = function() { changePhase(parseInt(this.dataset.phase)); };
    });

    // Dica Fase 3
    const hintBtn = document.getElementById('hint-button');
    if(hintBtn) hintBtn.onclick = function() {
        if(!currentWord) return;
        const randSyl = currentWord.syllables[Math.floor(Math.random() * currentWord.syllables.length)];
        const hintText = document.getElementById('hint-text');
        if(hintText) hintText.innerHTML = `Dica: A palavra contém a sílaba "<strong>${randSyl}</strong>"`;
        this.disabled = true;
    };

    // Busca
    const searchInput = document.getElementById('wordSearch');
    if(searchInput) searchInput.oninput = function(e) {
        const term = e.target.value.toLowerCase();
        document.querySelectorAll('.word-card').forEach(card => {
            const txt = card.innerText.toLowerCase();
            card.style.display = txt.includes(term) ? 'block' : 'none';
        });
    };
}

function updateStatsDisplay() {
    const correctEl = document.getElementById('correct-count');
    if(correctEl) correctEl.textContent = sessionStats.correct;

    const attemptEl = document.getElementById('attempt-count');
    if(attemptEl) attemptEl.textContent = sessionStats.attempts;

    const totalEl = document.getElementById('total-words-game');
    if(totalEl) totalEl.textContent = sessionStats.total;
}

function showStatus(msg, type) {
    const el = document.getElementById('teacher-status');
    if(el) {
        el.textContent = msg;
        el.className = 'status-message status-' + type;
        el.style.display = 'block';
        setTimeout(() => el.style.display = 'none', 3000);
    }
}

// Sons
function playSuccessSound() { beep(800, 150, 'sine'); setTimeout(()=>beep(1200, 300, 'sine'), 150); }
function playErrorSound() { beep(200, 300, 'sawtooth'); }
function beep(f, d, t) {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.connect(g); g.connect(ctx.destination);
    osc.type = t; osc.frequency.value = f;
    osc.start(); setTimeout(() => { osc.stop(); ctx.close(); }, d);
}