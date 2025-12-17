// ============================================
// SISTEMA DE CONSCIÊNCIA FONOLÓGICA - APP. JS
// Lógica principal do jogo (modo aluno)
// ============================================

// ===== VARIÁVEIS GLOBAIS =====
let currentPhase = 1;
let currentWord = null;
let wordsList = [];
let stats = { correct: 0, wrong: 0, total: 0 };
let startTime = null;
let sessaoId = obterSessaoId();

// ===== INICIALIZAÇÃO =====
document.addEventListener('DOMContentLoaded', async function() {
    console.log('Sistema iniciado!');
    await loadWords();
    nextWord();
});

// ===== CARREGAR PALAVRAS DO BANCO =====
async function loadWords() {
    try {
        wordsList = await api.getPalavras();
        console.log('Palavras carregadas do banco:', wordsList.length);

        if (isTeacherMode) {
            displayWordsGrid();
        }
    } catch (error) {
        console.error('Erro ao carregar palavras:', error);
        // Fallback para dados locais se API falhar
        const localData = localStorage.getItem('phonologicalWords');
        if (localData) {
            wordsList = JSON. parse(localData);
            console.log('Palavras carregadas do localStorage:', wordsList.length);
        } else {
            console.warn('Nenhuma palavra disponível.  Adicione palavras no modo professor.');
        }
    }
}

// ===== SALVAR ESTATÍSTICAS =====
async function saveStatistic(acertos, erros) {
    const endTime = Date.now();
    const tempoResposta = startTime ? Math.floor((endTime - startTime) / 1000) : 0;

    const estatisticaData = {
        sessao_id: sessaoId,
        palavra_id: currentWord ?  currentWord.id : null,
        fase: currentPhase,
        acertos:  acertos,
        erros:  erros,
        tentativas:  acertos + erros,
        tempo_resposta: tempoResposta
    };

    try {
        await api.saveEstatistica(estatisticaData);
        console.log('Estatística salva:', estatisticaData);
    } catch (error) {
        console.error('Erro ao salvar estatística:', error);
    }
}

// ===== PRÓXIMA PALAVRA =====
function nextWord() {
    const phaseWords = wordsList. filter(w => w.fase === currentPhase);

    if (phaseWords.length === 0) {
        showFeedback('Nenhuma palavra disponível para esta fase.  Adicione palavras no modo professor!', 'error');
        return;
    }

    currentWord = phaseWords[Math.floor(Math.random() * phaseWords.length)];
    startTime = Date.now();
    loadCurrentWord();
}

// ===== CARREGAR PALAVRA ATUAL =====
function loadCurrentWord() {
    if (! currentWord) return;

    console.log('Carregando palavra:', currentWord);

    // Imagem
    const img = document.getElementById('wordImage');
    const placeholder = document.getElementById('imagePlaceholder');

    if (currentWord.imagem_base64) {
        img.src = currentWord.imagem_base64;
        img.style.display = 'block';
        placeholder. style.display = 'none';
    } else {
        img.style.display = 'none';
        placeholder.style.display = 'block';
        placeholder.innerHTML = '<i class="fas fa-image"></i><p>' + currentWord.palavra + '</p>';
    }

    // Limpar estados anteriores
    document.getElementById('feedback').style.display = 'none';
    document.getElementById('feedback').className = 'feedback';

    // Configurar fase específica
    if (currentPhase === 1) {
        setupPhase1();
    } else if (currentPhase === 2) {
        setupPhase2();
    } else if (currentPhase === 3) {
        setupPhase3();
    }
}

// ===== CONFIGURAR FASE 1 (SÍLABAS) =====
function setupPhase1() {
    const grid = document.getElementById('syllableGrid');
    grid.innerHTML = '';

    for (let i = 1; i <= 6; i++) {
        grid.innerHTML += `
            <div class="syllable-box" onclick="selectSyllable(${i})">
                <div class="syllable-dot"></div>
            </div>
        `;
    }
}

// ===== SELECIONAR SÍLABA =====
function selectSyllable(num) {
    document.querySelectorAll('.syllable-box').forEach((box, index) => {
        if (index < num) {
            box.classList.add('selected');
        } else {
            box.classList.remove('selected');
        }
    });
}

// ===== CONFIGURAR FASE 2 (FONEMAS) =====
function setupPhase2() {
    const container = document.getElementById('phonemeInputs');
    const word = currentWord.palavra;
    container.innerHTML = '';

    const hiddenPositions = [];
    const numToHide = Math.min(3, Math.floor(word.length / 2));

    while (hiddenPositions.length < numToHide) {
        const pos = Math.floor(Math.random() * word.length);
        if (!hiddenPositions.includes(pos)) {
            hiddenPositions.push(pos);
        }
    }

    for (let i = 0; i < word.length; i++) {
        if (hiddenPositions.includes(i)) {
            container.innerHTML += `<input type="text" class="phoneme-input" maxlength="1" data-letter="${word[i]}" data-position="${i}">`;
        } else {
            container. innerHTML += `<input type="text" class="phoneme-input" value="${word[i]}" readonly style="background:  #e6f2ff;">`;
        }
    }
}

// ===== CONFIGURAR FASE 3 (ESCRITA) =====
function setupPhase3() {
    const input = document.getElementById('wordInput');
    input.value = '';
    input.classList.remove('correct', 'incorrect');

    document.getElementById('letterCount').textContent = currentWord.palavra.length;
}

// ===== VERIFICAR RESPOSTA =====
async function checkAnswer() {
    if (!currentWord) return;

    let isCorrect = false;
    let acertos = 0;
    let erros = 0;

    if (currentPhase === 1) {
        // FASE 1: Contar sílabas
        const selected = document.querySelectorAll('.syllable-box.selected').length;
        const correct = currentWord.silabas.length;
        isCorrect = selected === correct;

        if (isCorrect) {
            acertos = 1;
            showFeedback(`🎉 Parabéns! A palavra ${currentWord.palavra} tem ${correct} sílaba${correct > 1 ? 's' :  ''}! <br><span class="word-result">${currentWord.silabas.join('<span class="syllable-separator">-</span>')}</span>`, 'success');
            stats.correct++;
        } else {
            erros = 1;
            showFeedback(`😢 Ops! A palavra ${currentWord.palavra} tem ${correct} sílaba${correct > 1 ? 's' : ''}, não ${selected}. `, 'error');
            stats.wrong++;
        }
    } else if (currentPhase === 2) {
        // FASE 2: Completar fonemas
        const inputs = document.querySelectorAll('#phonemeInputs .phoneme-input:not([readonly])');
        let allCorrect = true;

        inputs.forEach(input => {
            const userLetter = input.value.toUpperCase();
            const correctLetter = input.dataset.letter;

            if (userLetter === correctLetter) {
                input. classList.add('correct');
                input.classList.remove('incorrect');
            } else {
                input.classList.add('incorrect');
                input.classList.remove('correct');
                allCorrect = false;
            }
        });

        isCorrect = allCorrect;

        if (isCorrect) {
            acertos = 1;
            showFeedback(`🎉 Perfeito!  Você completou a palavra corretamente!<br><span class="word-result">${currentWord.palavra}</span>`, 'success');
            stats.correct++;
        } else {
            erros = 1;
            showFeedback(`😢 Quase lá! Tente de novo.`, 'error');
            stats.wrong++;
        }
    } else if (currentPhase === 3) {
        // FASE 3: Escrever palavra completa
        const input = document.getElementById('wordInput');
        const userWord = input. value.trim().toUpperCase();
        const correctWord = currentWord.palavra;

        isCorrect = userWord === correctWord;

        if (isCorrect) {
            acertos = 1;
            input.classList.add('correct');
            input.classList.remove('incorrect');
            showFeedback(`🎉 Excelente! Você escreveu corretamente! <br><span class="word-result">${correctWord}</span>`, 'success');
            stats.correct++;
        } else {
            erros = 1;
            input. classList.add('incorrect');
            input.classList.remove('correct');
            showFeedback(`😢 Não é bem assim. A palavra correta é:  ${correctWord}`, 'error');
            stats.wrong++;
        }
    }

    stats.total++;
    updateStats();

    // Salvar estatística no banco
    await saveStatistic(acertos, erros);
}

// ===== TENTAR NOVAMENTE =====
function retryWord() {
    if (currentPhase === 1) {
        document.querySelectorAll('.syllable-box').forEach(box => {
            box.classList.remove('selected');
        });
    } else if (currentPhase === 2) {
        document. querySelectorAll('#phonemeInputs .phoneme-input:not([readonly])').forEach(input => {
            input.value = '';
            input.classList. remove('correct', 'incorrect');
        });
    } else if (currentPhase === 3) {
        const input = document.getElementById('wordInput');
        input.value = '';
        input.classList.remove('correct', 'incorrect');
    }

    document.getElementById('feedback').style.display = 'none';
}

// ===== MOSTRAR FEEDBACK =====
function showFeedback(message, type) {
    const feedback = document.getElementById('feedback');
    feedback.innerHTML = message;
    feedback.className = 'feedback ' + type;
    feedback.style.display = 'block';
}

// ===== ATUALIZAR ESTATÍSTICAS =====
function updateStats() {
    document.getElementById('statCorrect').textContent = stats.correct;
    document.getElementById('statWrong').textContent = stats.wrong;
    document.getElementById('statTotal').textContent = stats.total;
}

// ===== SELECIONAR FASE =====
function selectPhase(phase) {
    currentPhase = phase;

    document.querySelectorAll('.phase-btn').forEach(btn => {
        btn.classList.remove('active');
    });
    document.querySelector(`.phase-btn[data-phase="${phase}"]`).classList.add('active');

    const gameArea = document.getElementById('gameArea');
    gameArea.className = 'game-area phase-' + phase;

    const phaseInfos = {
        1: 'Conte quantas sílabas tem a palavra! ',
        2: 'Complete com as letras que faltam!',
        3: 'Escreva a palavra completa!'
    };
    document.getElementById('phaseInfo').textContent = phaseInfos[phase];

    nextWord();
}

// ===== MOSTRAR PRIMEIRA LETRA (DICA FASE 3) =====
function showFirstLetter() {
    if (! currentWord) return;

    const input = document.getElementById('wordInput');
    const firstLetter = currentWord.palavra[0];

    if (! input.value) {
        input.value = firstLetter;
        showFeedback(`💡 Dica: A palavra começa com "${firstLetter}"`, 'success');
    }
}