// Состояние приложения
const state = {
    currentView: 'lectures', // 'lectures', 'reader', 'tasks'
    currentLecture: null
};

// Элементы DOM
const views = {
    lectures: document.getElementById('lectures-view'),
    reader: document.getElementById('lecture-reader'),
    tasks: document.getElementById('tasks-view'),
    profile: document.getElementById('profile-view')
};

const navButtons = {
    lectures: document.getElementById('nav-lectures'),
    tasks: document.getElementById('nav-tasks'),
    profile: document.getElementById('nav-profile')
};

const lectureBody = document.getElementById('lecture-body');

// Функция переключения вкладок
function switchTab(tabName) {
    // Если мы в режиме чтения и нажали "Задания" (или Профиль), уходим из читалки
    if (state.currentView === 'reader' && tabName !== 'reader') {
        views.reader.classList.remove('visible');
        views.reader.classList.add('hidden');
    }

    // Если нажали "Лекции" будучи в читалке, возвращаемся к списку (уже реализовано в showLectures, но для табов)
    if (state.currentView === 'reader' && tabName === 'lectures') {
        showLectures();
        return;
    }

    // Скрываем все views
    Object.values(views).forEach(el => {
        if (el) { // safety check
            el.classList.remove('visible');
            el.classList.add('hidden');
        }
    });

    // Показываем нужный
    if (views[tabName]) {
        views[tabName].classList.remove('hidden');
        views[tabName].classList.add('visible');
    }

    // Обновляем кнопки навигации
    navButtons.lectures.classList.toggle('active', tabName === 'lectures');
    navButtons.tasks.classList.toggle('active', tabName === 'tasks');
    navButtons.profile.classList.toggle('active', tabName === 'profile');

    state.currentView = tabName;
    window.scrollTo(0, 0);
}

// Функция открытия лекции
function openLecture(filename) {
    // Показываем загрузку или просто переходим
    // Скрываем список, показываем читалку
    views.lectures.classList.remove('visible');
    views.lectures.classList.add('hidden');
    views.reader.classList.remove('hidden');
    views.reader.classList.add('visible');

    // Подгружаем скрипт лекции
    // Удаляем старый скрипт лекции если он был (опционально, но лучше просто загружать новый)
    const script = document.createElement('script');
    script.src = `lection/${filename}`;
    script.onload = () => {
        console.log(`Lecture ${filename} loaded`);
    };
    script.onerror = () => {
        lectureBody.innerHTML = '<p style="color: red;">Ошибка загрузки лекции.</p>';
    };
    document.body.appendChild(script);

    state.currentView = 'reader';
    window.scrollTo(0, 0);
}

// Функция возврата к списку
function showLectures() {
    views.reader.classList.remove('visible');
    views.reader.classList.add('hidden');
    views.lectures.classList.remove('hidden');
    views.lectures.classList.add('visible');
    state.currentView = 'lectures';
}

// Глобальная функция, которую вызывает файл лекции
window.loadLectureContent = function (title, contentHTML) {
    document.getElementById('reader-title').textContent = title;
    document.getElementById('lecture-body').innerHTML = contentHTML;

    // Render MathJax
    if (window.MathJax) {
        window.MathJax.typesetPromise();
    }

    if (window.feather) {
        feather.replace();
    }
};

// --- Quiz Engine & Persistence ---
const QuizManager = {
    state: {
        currentQuizId: null,
        dataset: [],
        currentIndex: 0,
        score: 0,
        mistakes: [], // Array of question objects
    },

    // Safe localStorage wrapper
    storage: {
        get(key) {
            try {
                return JSON.parse(localStorage.getItem(key));
            } catch (e) {
                console.warn('Storage access failed:', e);
                return null;
            }
        },
        set(key, value) {
            try {
                localStorage.setItem(key, JSON.stringify(value));
            } catch (e) {
                console.warn('Storage save failed:', e);
            }
        }
    },

    // Load progress
    getHistory() {
        return this.storage.get('quiz_history') || {};
    },

    saveHistory(quizId, score, total, mistakes) {
        const history = this.getHistory();
        history[quizId] = { score, total, date: Date.now() };

        // Save mistakes globally
        let globalMistakes = this.storage.get('global_mistakes') || [];

        // Add new mistakes, avoiding duplicates
        mistakes.forEach(m => {
            if (!globalMistakes.some(gm => gm.question === m.question)) {
                globalMistakes.push({ ...m, sourceQuiz: quizId });
            }
        });

        this.storage.set('quiz_history', history);
        this.storage.set('global_mistakes', globalMistakes);

        this.updateStatsUI();
    },

    updateStatsUI() {
        const history = this.getHistory();
        const totalQuizzes = Object.keys(history).length;
        const totalScore = Object.values(history).reduce((acc, val) => acc + val.score, 0);

        // Update dashboard if exists
        const statsContainer = document.getElementById('quiz-stats-display');
        if (statsContainer) {
            if (totalQuizzes === 0) {
                statsContainer.innerHTML = `
                    <div style="text-align:center; padding: 20px; opacity: 0.6; font-size: 14px;">
                        Проходите тесты, чтобы увидеть статистику
                    </div>
                 `;
            } else {
                statsContainer.innerHTML = `
                    <div style="display:flex; gap:16px; justify-content:center; margin-bottom:24px;">
                        <div style="background:rgba(255,255,255,0.05); padding:12px 20px; border-radius:16px;">
                            <div style="font-size:12px; opacity:0.7">Пройдено тестов</div>
                            <div style="font-size:20px; font-weight:700">${totalQuizzes}</div>
                        </div>
                        <div style="background:rgba(255,255,255,0.05); padding:12px 20px; border-radius:16px;">
                            <div style="font-size:12px; opacity:0.7">Общий счет</div>
                            <div style="font-size:20px; font-weight:700; color:var(--accent-green, #10b981)">${totalScore}</div>
                        </div>
                    </div>
                `;
            }
        }

        // Show/Hide "Work on Mistakes" button
        const mistakes = this.storage.get('global_mistakes') || [];
        const mistakesBtn = document.getElementById('btn-mistakes');
        if (mistakesBtn) {
            if (mistakes.length > 0) {
                mistakesBtn.classList.remove('hidden');
                mistakesBtn.querySelector('.lecture-desc').textContent = `${mistakes.length} вопросов требуют внимания`;
            } else {
                mistakesBtn.classList.add('hidden');
            }
        }
    }
};

let currentQuizInstructions = null;

function openTask(filename) {
    const script = document.createElement('script');
    script.src = `question/${filename}`;
    script.onload = () => console.log(`Task ${filename} loaded`);
    script.onerror = () => alert('Ошибка загрузки задания');
    document.body.appendChild(script);
}

// --- Formula Matching Game Engine ---
const GameManager = {
    state: {
        cards: [],
        selectedCard: null,
        matchesFound: 0,
        totalPairs: 0,
        isLocked: false // Prevent clicking while animating
    },

    startGame(data) {
        // Prepare game data: take 10 random pairs (20 cards) for "more" challenge
        // Ensure shuffleArray is available
        const shuffledData = shuffleArray(data).slice(0, 10);

        let cards = [];
        shuffledData.forEach(item => {
            // Create two cards for each item: one formula, one name
            cards.push({ id: item.id, content: item.formula, type: 'formula', isMatched: false });
            cards.push({ id: item.id, content: item.name, type: 'name', isMatched: false });
        });

        // Shuffle the cards on the board
        this.state.cards = shuffleArray(cards);
        this.state.matchesFound = 0;
        this.state.totalPairs = shuffledData.length;
        this.state.selectedCard = null;
        this.state.isLocked = false;

        // Switch View
        document.getElementById('task-player').classList.remove('hidden');
        document.getElementById('task-player').classList.add('visible');
        views.tasks.classList.remove('visible');
        views.tasks.classList.add('hidden');

        this.renderGrid();
    },

    renderGrid() {
        const container = document.getElementById('task-player');

        // Generate Cards HTML
        let cardsHTML = this.state.cards.map((card, index) => {
            const visibilityClass = card.isMatched ? 'invisible' : '';
            const selectedClass = (this.state.selectedCard && this.state.selectedCard.index === index) ? 'selected' : '';

            // Adjust font size for longer text
            const textStyle = card.content.length > 20 ? 'font-size:14px;' : 'font-size:18px;';

            return `
                <div class="game-card ${visibilityClass} ${selectedClass}" 
                     onclick="handleGameCardClick(${index})"
                     style="${textStyle}">
                    ${card.content}
                </div>
            `;
        }).join('');

        container.innerHTML = `
            <div class="repo-header quiz-header" style="margin-bottom: 20px; display: flex; align-items: center; justify-content: space-between;">
                <button class="back-btn" onclick="closeQuiz()">
                    <i data-feather="arrow-left"></i>
                </button>
                <div style="text-align:center;">
                    <div class="reader-header-title">Найди Пару</div>
                    <div style="font-size:13px; opacity:0.7">Найдено: ${this.state.matchesFound} / ${this.state.totalPairs}</div>
                </div>
                <div style="width:40px;"></div> <!-- Spacer -->
            </div>
            
            <div class="game-grid">
                ${cardsHTML}
            </div>
        `;
        if (window.feather) feather.replace();
    },

    handleCardClick(index) {
        if (this.state.isLocked) return;

        const card = this.state.cards[index];
        if (card.isMatched) return;

        // If clicking the same card
        if (this.state.selectedCard && this.state.selectedCard.index === index) {
            this.state.selectedCard = null;
            this.renderGrid();
            return;
        }

        // Select first card
        if (!this.state.selectedCard) {
            this.state.selectedCard = { ...card, index };
            this.renderGrid();
            return;
        }

        // Compare with second card
        const first = this.state.selectedCard;
        const second = { ...card, index };

        if (first.id === second.id) {
            // Match!
            this.state.cards[first.index].isMatched = true;
            this.state.cards[second.index].isMatched = true;
            this.state.matchesFound++;
            this.state.selectedCard = null;
            this.renderGrid();

            if (this.state.matchesFound === this.state.totalPairs) {
                setTimeout(() => this.finishGame(), 500);
            }
        } else {
            // Mismatch
            // Visual highlight for mismatch would be good, here we use timeout
            this.state.isLocked = true;

            // Re-render to show second selection
            // We need to manually add 'wrong' class via DOM to avoid full re-render flickering or complex state
            const grids = document.querySelectorAll('.game-card');
            if (grids[first.index]) grids[first.index].classList.add('wrong');
            if (grids[second.index]) grids[second.index].classList.add('wrong');

            setTimeout(() => {
                if (grids[first.index]) grids[first.index].classList.remove('wrong');
                if (grids[second.index]) grids[second.index].classList.remove('wrong');
                this.state.selectedCard = null;
                this.state.isLocked = false;
                this.renderGrid();
            }, 800);
        }
    },

    finishGame() {
        const container = document.getElementById('task-player');
        container.innerHTML = `
            <div class="quiz-result-card">
                <i data-feather="check-circle" style="width:64px; height:64px; color:#10b981; margin-bottom:16px;"></i>
                <h2>Отлично!</h2>
                <p style="opacity:0.8; margin-bottom:24px;">Вы нашли все пары.</p>
                <button class="quiz-btn primary" onclick="closeQuiz()">Вернуться</button>
                <button class="quiz-btn" onclick="openTask('formulas.js')" style="background:transparent; border:1px solid rgba(255,255,255,0.2); margin-top:12px; color:#fff;">Сыграть еще раз</button>
            </div>
        `;
        if (window.feather) feather.replace();
    }
};

window.loadFormulaData = function (data) {
    GameManager.startGame(data);
};

window.handleGameCardClick = function (index) {
    GameManager.handleCardClick(index);
};

window.loadQuizData = function (title, questions) {
    startQuiz(title, questions);
};

function startQuiz(title, questions, isMistakesMode = false) {
    // Shuffle questions for randomness
    const shuffledQuestions = shuffleArray([...questions]);

    QuizManager.state = {
        currentQuizId: title,
        dataset: shuffledQuestions,
        currentIndex: 0,
        score: 0,
        mistakes: []
    };

    // Toggle Views
    document.getElementById('task-player').classList.remove('hidden');
    document.getElementById('task-player').classList.add('visible');
    views.tasks.classList.remove('visible');
    views.tasks.classList.add('hidden');

    renderQuizStep(isMistakesMode);
}

function shuffleArray(array) {
    for (let i = array.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [array[i], array[j]] = [array[j], array[i]];
    }
    return array;
}

function renderQuizStep(isMistakesMode) {
    const { dataset, currentIndex, score } = QuizManager.state;
    const container = document.getElementById('task-player');

    // Progress Bar
    const progress = ((currentIndex) / dataset.length) * 100;

    if (currentIndex >= dataset.length) {
        // Finish Quiz
        finishQuiz(isMistakesMode);
        return;
    }

    const q = dataset[currentIndex];

    let optionsHTML = '';
    q.options.forEach((opt, idx) => {
        optionsHTML += `<button class="quiz-option" onclick="handleAnswer(${idx})">${opt}</button>`;
    });

    container.innerHTML = `
        <div class="reader-header" style="position:static; margin-bottom:20px; justify-content: space-between;">
             <button class="back-btn" onclick="closeQuiz()">
                <i data-feather="arrow-left"></i>
            </button>
            <div class="reader-header-title">${QuizManager.state.currentQuizId}</div>
            <div style="font-size:14px; font-weight:600; color:var(--accent-blue)">${currentIndex + 1}/${dataset.length}</div>
        </div>
        
        <!-- Progress Bar -->
        <div style="width:100%; height:4px; background:rgba(255,255,255,0.1); border-radius:2px; margin-bottom:24px; overflow:hidden;">
            <div style="width:${progress}%; height:100%; background:var(--accent-blue); transition:width 0.3s;"></div>
        </div>
        
        <div class="quiz-card">
            <h3 class="quiz-question">${q.question}</h3>
            <div class="quiz-options">
                ${optionsHTML}
            </div>
        </div>
    `;
    feather.replace();
}

window.handleAnswer = function (selectedIndex) {
    const state = QuizManager.state;
    const q = state.dataset[state.currentIndex];
    const options = document.querySelectorAll('.quiz-option');

    options.forEach(btn => btn.disabled = true);

    if (selectedIndex === q.correct) {
        options[selectedIndex].classList.add('correct');
        state.score++;

        // If in mistakes mode, remove this from global mistakes
        if (state.currentQuizId === 'Работа над ошибками') {
            removeFromGlobalMistakes(q.question);
        }
    } else {
        options[selectedIndex].classList.add('wrong');
        options[q.correct].classList.add('correct');
        state.mistakes.push(q);
    }

    setTimeout(() => {
        state.currentIndex++;
        renderQuizStep(state.currentQuizId === 'Работа над ошибками');
    }, 1500);
};

function finishQuiz(isMistakesMode) {
    const { currentQuizId, score, dataset, mistakes } = QuizManager.state;

    // Save Result
    if (!isMistakesMode) {
        QuizManager.saveHistory(currentQuizId, score, dataset.length, mistakes);
    } else {
        // Just refresh stats
        QuizManager.updateStatsUI();
    }

    const container = document.getElementById('task-player');
    const percentage = Math.round((score / dataset.length) * 100);
    let message = "Неплохо!";
    if (percentage === 100) message = "Идеально! 🏆";
    if (percentage < 50) message = "Нужно подучить...";

    container.innerHTML = `
        <div class="repo-header quiz-header">
            <button class="back-btn" onclick="closeQuiz()">
                <i data-feather="arrow-left"></i>
            </button>
            <h2>Результат</h2>
        </div>
        <div class="quiz-result-card">
            <div class="quiz-score">${score} / ${dataset.length}</div>
            <p style="font-size:18px; color:#fff; margin-bottom:8px;">${message}</p>
            <p style="font-size:14px; opacity:0.7">Ошибок: ${mistakes.length}</p>
            <button class="quiz-btn primary" onclick="closeQuiz()">Вернуться к заданиям</button>
        </div>
    `;
    feather.replace();
}

function removeFromGlobalMistakes(questionText) {
    let globalMistakes = QuizManager.storage.get('global_mistakes') || [];
    globalMistakes = globalMistakes.filter(m => m.question !== questionText);
    QuizManager.storage.set('global_mistakes', globalMistakes);
}

// Special Modes
window.startMistakesQuiz = function () {
    const mistakes = QuizManager.storage.get('global_mistakes') || [];
    if (mistakes.length === 0) {
        alert("Ошибок пока нет! Вы молодец.");
        return;
    }
    // Shuffle
    const shuffled = mistakes.sort(() => 0.5 - Math.random()).slice(0, 15);
    startQuiz("Работа над ошибками", shuffled, true);
};

window.startBlitzQuiz = function () {
    // We need to fetch all questions. This is tricky without a backend.
    // Hack: Load all known quiz files? Or just rely on what we can.
    // For now, let's just make Blitz a placeholder or load a specific 'blitz' file.
    // Or better: The user loads specific quizzes.
    // Let's postpone true random blitz until we can preload all JS files.
    // Simple Blitz: Load Thermodynamics again mixed?
    // Let's disable Blitz for now or make it specific.
    alert("Блиц-режим: Скоро будет доступен (формируется база вопросов).");
};

window.closeQuiz = function () {
    document.getElementById('task-player').classList.remove('visible');
    document.getElementById('task-player').classList.add('hidden');

    views.tasks.classList.remove('hidden');
    views.tasks.classList.add('visible');

    QuizManager.updateStatsUI();
};

// Initial Stats Load
document.addEventListener('DOMContentLoaded', () => {
    setTimeout(QuizManager.updateStatsUI, 500);
});

// Защита от копирования и зума
document.addEventListener('contextmenu', event => event.preventDefault());

document.addEventListener('keydown', event => {
    // Запрет F12, Ctrl+U, Ctrl+S, Ctrl+C и т.д. может раздражать, но сделаем базовый
    if (event.ctrlKey && (event.key === 'u' || event.key === 's' || event.key === 'c')) {
        event.preventDefault();
    }
});

// Дополнительная защита от жестов на мобильных (уже есть в CSS, но для надежности)
document.addEventListener('gesturestart', function (e) {
    e.preventDefault();
});
