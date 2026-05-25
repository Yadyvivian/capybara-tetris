/**
 * CapiTetris - The Ultimate Chill Tetris Game
 * Core Engine, Web Audio Synthesizer, Confetti System, and Gallery Unlocks
 */

document.addEventListener('DOMContentLoaded', () => {
    // --- Global Error Boundary to Display Developer Errors on Screen ---
    window.onerror = function(message, source, lineno, colno, error) {
        console.error("Game Error caught:", message, "at", lineno, ":", colno);
        const errorDiv = document.createElement('div');
        errorDiv.style.position = 'fixed';
        errorDiv.style.bottom = '12px';
        errorDiv.style.left = '12px';
        errorDiv.style.background = 'rgba(230, 57, 70, 0.95)';
        errorDiv.style.color = '#fff';
        errorDiv.style.padding = '12px 18px';
        errorDiv.style.borderRadius = '10px';
        errorDiv.style.zIndex = '99999';
        errorDiv.style.fontSize = '13px';
        errorDiv.style.fontFamily = 'monospace';
        errorDiv.style.boxShadow = '0 5px 15px rgba(0,0,0,0.5)';
        errorDiv.style.maxWidth = '90%';
        errorDiv.innerText = `⚠️ CapiTetris Error: ${message} (Línea ${lineno}:${colno})`;
        document.body.appendChild(errorDiv);
        return false;
    };

    // --- Canvas Elements & Contexts ---
    const boardCanvas = document.getElementById('canvas-board');
    const boardCtx = boardCanvas.getContext('2d');
    const holdCanvas = document.getElementById('canvas-hold');
    const holdCtx = holdCanvas.getContext('2d');
    const nextCanvas = document.getElementById('canvas-next');
    const nextCtx = nextCanvas.getContext('2d');

    // --- UI Elements ---
    const scoreElement = document.getElementById('score');
    const levelElement = document.getElementById('level');
    const linesElement = document.getElementById('lines');
    const progressFill = document.getElementById('unlock-progress');
    const nextUnlockLevelText = document.getElementById('next-unlock-level');
    const unlockedCountText = document.getElementById('unlocked-count');
    const finalScoreText = document.getElementById('final-score');
    const finalLevelText = document.getElementById('final-level');

    // Overlays & Modals
    const overlayStart = document.getElementById('overlay-start');
    const overlayPaused = document.getElementById('overlay-paused');
    const overlayGameOver = document.getElementById('overlay-gameover');
    const modalUnlock = document.getElementById('modal-unlock');
    const modalImg = document.getElementById('modal-img');
    const modalTitle = document.getElementById('modal-title');
    const modalDesc = document.getElementById('modal-desc');
    const modalClose = document.getElementById('modal-close');
    const modalBtnOk = document.getElementById('modal-btn-ok');

    const modalRules = document.getElementById('modal-rules');
    const rulesClose = document.getElementById('rules-close');
    const rulesBtnOk = document.getElementById('rules-btn-ok');

    // Control Buttons
    const btnStart = document.getElementById('btn-start');
    const btnResume = document.getElementById('btn-resume');
    const btnRestart = document.getElementById('btn-restart');
    const btnTheme = document.getElementById('btn-theme');
    const btnMusic = document.getElementById('btn-music');
    const btnRules = document.getElementById('btn-rules');

    // Mobile Virtual Buttons
    const mLeft = document.getElementById('m-btn-left');
    const mRight = document.getElementById('m-btn-right');
    const mDown = document.getElementById('m-btn-down');
    const mRotate = document.getElementById('m-btn-rotate');
    const mHold = document.getElementById('m-btn-hold');
    const mDrop = document.getElementById('m-btn-drop');

    // --- Preload Block Image ---
    const capyBlockImg = new Image();
    capyBlockImg.src = 'assets/block.png';
    let isBlockImageLoaded = false;
    capyBlockImg.onload = () => { isBlockImageLoaded = true; };

    // --- Audio System (Web Audio API Synthesizer) ---
    let audioCtx = null;
    let isMuted = true;
    let spaMusicInterval = null;
    let ambientSynthNode = null;

    function initAudio() {
        try {
            if (!audioCtx) {
                audioCtx = new (window.AudioContext || window.webkitAudioContext)();
            }
            if (audioCtx && audioCtx.state === 'suspended') {
                audioCtx.resume();
            }
        } catch (e) {
            console.warn('AudioContext failed to initialize:', e);
            audioCtx = null;
        }
    }

    // Cute Bubble/Water Drop Sound for Movement/Rotate
    function playSynthSound(freqStart, freqEnd, duration, type = 'sine', volume = 0.1) {
        if (isMuted || !audioCtx) return;
        try {
            const osc = audioCtx.createOscillator();
            const gain = audioCtx.createGain();
            osc.connect(gain);
            gain.connect(audioCtx.destination);

            osc.type = type;
            osc.frequency.setValueAtTime(freqStart, audioCtx.currentTime);
            osc.frequency.exponentialRampToValueAtTime(freqEnd, audioCtx.currentTime + duration);

            gain.gain.setValueAtTime(volume, audioCtx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + duration);

            osc.start();
            osc.stop(audioCtx.currentTime + duration);
        } catch (e) {
            console.log('Audio play error:', e);
        }
    }

    function playMoveSound() {
        playSynthSound(400, 600, 0.08, 'sine', 0.05);
    }

    // High fidelity cute bubble chime
    function playRotateSound() {
        playSynthSound(300, 100, 0.15, 'sine', 0.08);
    }

    function playHoldSound() {
        playSynthSound(150, 450, 0.2, 'triangle', 0.08);
    }

    function playLineClearSound(linesCleared) {
        if (isMuted || !audioCtx) return;
        try {
            const baseNotes = [261.63, 329.63, 392.00, 523.25]; // C major notes
            const count = Math.min(linesCleared, 4);

            for (let i = 0; i < count; i++) {
                const noteFreq = baseNotes[i];
                setTimeout(() => {
                    playSynthSound(noteFreq, noteFreq * 1.5, 0.35, 'triangle', 0.08);
                }, i * 80);
            }
        } catch (e) {}
    }

    function playLevelUpSound() {
        if (isMuted || !audioCtx) return;
        try {
            const freqs = [523.25, 659.25, 783.99, 1046.50];
            freqs.forEach((freq, idx) => {
                setTimeout(() => {
                    playSynthSound(freq, freq * 1.2, 0.4, 'sine', 0.1);
                }, idx * 100);
            });
        } catch (e) {}
    }

    function playGameOverSound() {
        playSynthSound(220, 80, 0.8, 'sawtooth', 0.07);
    }

    // Dynamic procedural spa ambient loop (waves and wind chimes!)
    function startSpaAmbientMusic() {
        if (isMuted) return;
        initAudio();
        if (!audioCtx) return; // Critical safety check!
        
        try {
            if (!ambientSynthNode) {
                const bufferSize = audioCtx.sampleRate * 2;
                const noiseBuffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
                const output = noiseBuffer.getChannelData(0);
                for (let i = 0; i < bufferSize; i++) {
                    output[i] = Math.random() * 2 - 1;
                }
                
                const whiteNoise = audioCtx.createBufferSource();
                whiteNoise.buffer = noiseBuffer;
                whiteNoise.loop = true;
                
                const filter = audioCtx.createBiquadFilter();
                filter.type = 'lowpass';
                filter.Q.value = 1.0;
                
                const gain = audioCtx.createGain();
                gain.gain.value = 0.015;
                
                whiteNoise.connect(filter);
                filter.connect(gain);
                gain.connect(audioCtx.destination);
                
                whiteNoise.start();
                ambientSynthNode = { whiteNoise, filter, gain };
                
                let waveDir = 1;
                setInterval(() => {
                    if (isMuted || !audioCtx) return;
                    const baseFreq = 180;
                    const rangeFreq = 220;
                    const currentFreq = baseFreq + (Math.sin(Date.now() / 4000) + 1) * 0.5 * rangeFreq;
                    filter.frequency.setValueAtTime(currentFreq, audioCtx.currentTime);
                }, 100);
            } else {
                ambientSynthNode.gain.gain.setValueAtTime(0.015, audioCtx.currentTime);
            }
            
            const chimes = [293.66, 329.63, 392.00, 440.00, 587.33, 659.25, 783.99]; // D pentatonic
            if (spaMusicInterval) clearInterval(spaMusicInterval);
            spaMusicInterval = setInterval(() => {
                if (isMuted || !audioCtx) return;
                const randomNote = chimes[Math.floor(Math.random() * chimes.length)];
                playSynthSound(randomNote, randomNote, 1.8, 'sine', 0.035);
            }, 3000 + Math.random() * 4000);
        } catch(e) {
            console.log("Error launching ambient synth:", e);
        }
    }

    function stopSpaAmbientMusic() {
        if (ambientSynthNode && audioCtx) {
            try {
                ambientSynthNode.gain.gain.setValueAtTime(0.0001, audioCtx.currentTime);
            } catch (e) {}
        }
        if (spaMusicInterval) {
            clearInterval(spaMusicInterval);
        }
    }

    // --- Floating Elements in Background ---
    const bgContainer = document.getElementById('spa-background');
    
    function createSpaElements() {
        for (let i = 0; i < 15; i++) {
            setTimeout(spawnYuzu, Math.random() * 8000);
            setTimeout(spawnBubble, Math.random() * 8000);
        }
    }

    function spawnYuzu() {
        if (!bgContainer) return;
        const yuzu = document.createElement('div');
        yuzu.className = 'spa-yuzu';
        const size = Math.random() * 25 + 25;
        yuzu.style.width = `${size}px`;
        yuzu.style.height = `${size}px`;
        yuzu.style.left = `${Math.random() * 100}vw`;
        yuzu.style.animationDuration = `${Math.random() * 10 + 10}s`;
        yuzu.innerText = '🍊';
        bgContainer.appendChild(yuzu);
        
        yuzu.addEventListener('animationend', () => {
            yuzu.remove();
            spawnYuzu();
        });
    }

    function spawnBubble() {
        if (!bgContainer) return;
        const bubble = document.createElement('div');
        bubble.className = 'spa-bubble';
        const size = Math.random() * 12 + 6;
        bubble.style.width = `${size}px`;
        bubble.style.height = `${size}px`;
        bubble.style.left = `${Math.random() * 100}vw`;
        bubble.style.animationDuration = `${Math.random() * 6 + 6}s`;
        bgContainer.appendChild(bubble);

        bubble.addEventListener('animationend', () => {
            bubble.remove();
            spawnBubble();
        });
    }

    createSpaElements();

    // --- Theme System ---
    const themes = [
        { name: 'Warm Spa', bg: 'radial-gradient(circle at 50% 50%, #1e1b29 0%, #0d0c14 100%)', text: '#f5eedc', orange: '#ff9f1c' },
        { name: 'Cosmic Space', bg: 'radial-gradient(circle at 50% 50%, #0b132b 0%, #020408 100%)', text: '#e0f2fe', orange: '#3b82f6' },
        { name: 'Earthy Forest', bg: 'radial-gradient(circle at 50% 50%, #1a2a1a 0%, #0a0f0a 100%)', text: '#ecfdf5', orange: '#10b981' },
        { name: 'Sunset Glow', bg: 'radial-gradient(circle at 50% 50%, #3a1c1c 0%, #140505 100%)', text: '#fff1f2', orange: '#f43f5e' }
    ];
    let currentThemeIdx = 0;

    btnTheme.addEventListener('click', () => {
        currentThemeIdx = (currentThemeIdx + 1) % themes.length;
        const theme = themes[currentThemeIdx];
        bgContainer.style.background = theme.bg;
        document.documentElement.style.setProperty('--orange-yuzu', theme.orange);
        playSynthSound(300, 600, 0.25, 'sine', 0.05);
    });

    // --- Tetris Game Mechanics ---
    const COLS = 10;
    const ROWS = 20;
    const BLOCK_SIZE = 30;
    const GRID_COLOR = 'rgba(255, 255, 255, 0.03)';

    let grid = Array.from({ length: ROWS }, () => Array(COLS).fill(0));

    // Stats
    let score = 0;
    let level = 1;
    let lines = 0;
    let gameOver = false;
    let isPaused = false;
    let dropCounter = 0;
    let dropInterval = 1000; // ms
    let lastTime = 0;

    // Hold / Next pieces state
    let holdPiece = null;
    let hasHeld = false;
    let nextPiece = null;

    // Gallery unlock stages
    const galleryUnlocks = [
        { level: 2, cardId: 'card-spa', title: 'Bañito Termal Relajante', img: 'assets/spa.png', desc: 'Un capibara meditando pacíficamente en un baño caliente flotando de yuzus y cítricos. ¡Nivel de relajación infinito!' },
        { level: 4, cardId: 'card-sleeping', title: 'La Gran Siesta', img: 'assets/sleeping.png', desc: 'Acurrucado bajo una mantita abrigada y apoyado sobre una almohada. El capibara te enseña el verdadero significado del descanso.' },
        { level: 6, cardId: 'card-astronaut', title: 'Capi-Astronauta', img: 'assets/astronaut.png', desc: 'En el vacío espacial, entre nebulosas lejanas y estrellas titilantes. Un capibara que mantiene la calma interestelar.' },
        { level: 8, cardId: 'card-block', title: 'Capi Pixel-Art', img: 'assets/block.png', desc: '¡El capibara definitivo! Pixelado, clásico y tierno. Ahora eres parte de la elite de jugadores relajados.' }
    ];

    // Safe LocalStorage read/write to avoid sandboxed exceptions
    let unlockedLevels = [];
    try {
        const stored = localStorage.getItem('capi_unlocked_levels');
        if (stored) {
            unlockedLevels = JSON.parse(stored);
        }
    } catch (e) {
        console.warn('localStorage access is restricted. Defaulting to temporary session unlocks.', e);
    }

    // Pieces shapes and modern warm colors
    const TETROMINOES = {
        'I': {
            matrix: [
                [0, 0, 0, 0],
                [1, 1, 1, 1],
                [0, 0, 0, 0],
                [0, 0, 0, 0]
            ],
            color: '#2ec4b6'
        },
        'J': {
            matrix: [
                [1, 0, 0],
                [1, 1, 1],
                [0, 0, 0]
            ],
            color: '#4361ee'
        },
        'L': {
            matrix: [
                [0, 0, 1],
                [1, 1, 1],
                [0, 0, 0]
            ],
            color: '#ff9f1c'
        },
        'O': {
            matrix: [
                [1, 1],
                [1, 1]
            ],
            color: '#ffbe0b'
        },
        'S': {
            matrix: [
                [0, 1, 1],
                [1, 1, 0],
                [0, 0, 0]
            ],
            color: '#606c38'
        },
        'T': {
            matrix: [
                [0, 1, 0],
                [1, 1, 1],
                [0, 0, 0]
            ],
            color: '#b5179e'
        },
        'Z': {
            matrix: [
                [1, 1, 0],
                [0, 1, 1],
                [0, 0, 0]
            ],
            color: '#e63946'
        }
    };

    const KEYS = Object.keys(TETROMINOES);

    let currentPiece = null;

    class Piece {
        constructor(type) {
            this.type = type;
            this.matrix = TETROMINOES[type].matrix;
            this.color = TETROMINOES[type].color;
            
            this.x = Math.floor((COLS - this.matrix[0].length) / 2);
            this.y = this.matrix === TETROMINOES['I'].matrix ? -1 : 0;
        }

        rotate() {
            const size = this.matrix.length;
            const newMatrix = Array.from({ length: size }, () => Array(size).fill(0));
            for (let r = 0; r < size; r++) {
                for (let c = 0; c < size; c++) {
                    newMatrix[c][size - 1 - r] = this.matrix[r][c];
                }
            }
            return newMatrix;
        }
    }

    function createPiece(type) {
        return new Piece(type);
    }

    function getRandomPiece() {
        const type = KEYS[Math.floor(Math.random() * KEYS.length)];
        return createPiece(type);
    }

    // Spawn and trigger game start
    function spawnPiece() {
        if (!nextPiece) {
            nextPiece = getRandomPiece();
        }
        currentPiece = nextPiece;
        nextPiece = getRandomPiece();
        hasHeld = false;

        // Collision check at spawn -> Game Over
        if (checkCollision(currentPiece.x, currentPiece.y, currentPiece.matrix)) {
            gameOver = true;
            stopGame();
        }
    }

    // Check overlaps
    function checkCollision(x, y, matrix) {
        for (let r = 0; r < matrix.length; r++) {
            for (let c = 0; c < matrix[r].length; c++) {
                if (matrix[r][c]) {
                    const boardX = x + c;
                    const boardY = y + r;

                    if (boardX < 0 || boardX >= COLS || boardY >= ROWS) {
                        return true;
                    }

                    if (boardY >= 0 && grid[boardY][boardX]) {
                        return true;
                    }
                }
            }
        }
        return false;
    }

    // Merge piece to grid
    function mergePiece() {
        const m = currentPiece.matrix;
        for (let r = 0; r < m.length; r++) {
            for (let c = 0; c < m[r].length; c++) {
                if (m[r][c]) {
                    const boardY = currentPiece.y + r;
                    const boardX = currentPiece.x + c;
                    if (boardY >= 0) {
                        grid[boardY][boardX] = currentPiece.color;
                    }
                }
            }
        }
    }

    // Rotate with simple wall kicks
    function rotatePiece() {
        const oldMatrix = currentPiece.matrix;
        const newMatrix = currentPiece.rotate();
        
        const kicks = [0, -1, 1, -2, 2];
        for (let i = 0; i < kicks.length; i++) {
            const dx = kicks[i];
            if (!checkCollision(currentPiece.x + dx, currentPiece.y, newMatrix)) {
                currentPiece.x += dx;
                currentPiece.matrix = newMatrix;
                playRotateSound();
                return;
            }
        }
    }

    // Hold queue logic
    function performHold() {
        if (hasHeld) return;
        playHoldSound();
        const oldHold = holdPiece;
        holdPiece = createPiece(currentPiece.type);
        
        if (oldHold) {
            currentPiece = oldHold;
            currentPiece.x = Math.floor((COLS - currentPiece.matrix[0].length) / 2);
            currentPiece.y = currentPiece.type === 'I' ? -1 : 0;
        } else {
            spawnPiece();
        }
        hasHeld = true;
        drawHold();
    }

    // Hard drop (instant)
    function hardDrop() {
        let displacement = 0;
        while (!checkCollision(currentPiece.x, currentPiece.y + 1, currentPiece.matrix)) {
            currentPiece.y++;
            displacement++;
        }
        score += displacement * 2;
        playSynthSound(100, 200, 0.1, 'sawtooth', 0.08);
        lockAndAdvance();
    }

    // Fast soft drop down
    function softDrop() {
        if (!checkCollision(currentPiece.x, currentPiece.y + 1, currentPiece.matrix)) {
            currentPiece.y++;
            score += 1;
            dropCounter = 0;
            updateStatsUI();
            playMoveSound();
            return true;
        }
        return false;
    }

    function lockAndAdvance() {
        mergePiece();
        clearLines();
        spawnPiece();
        updateStatsUI();
    }

    // Line clearing mechanics & score
    function clearLines() {
        let linesCleared = 0;
        
        for (let r = ROWS - 1; r >= 0; r--) {
            if (grid[r].every(val => val !== 0)) {
                grid.splice(r, 1);
                grid.unshift(Array(COLS).fill(0));
                linesCleared++;
                r++;
            }
        }

        if (linesCleared > 0) {
            lines += linesCleared;
            
            const scoreMultiplier = [0, 100, 300, 500, 800];
            score += scoreMultiplier[linesCleared] * level;
            
            playLineClearSound(linesCleared);
            triggerLineClearAnimation();

            const newLevel = Math.floor(lines / 10) + 1;
            if (newLevel > level) {
                level = newLevel;
                playLevelUpSound();
                checkGalleryUnlocks();
                dropInterval = Math.max(100, 1000 - (level - 1) * 110);
            }
        }
    }

    function checkGalleryUnlocks() {
        galleryUnlocks.forEach(unlock => {
            if (level >= unlock.level && !unlockedLevels.includes(unlock.level)) {
                unlockedLevels.push(unlock.level);
                
                try {
                    localStorage.setItem('capi_unlocked_levels', JSON.stringify(unlockedLevels));
                } catch (e) {}
                
                setTimeout(() => {
                    triggerConfetti();
                    showUnlockModal(unlock);
                }, 600);
            }
        });
        updateGalleryUI();
    }

    function showUnlockModal(unlock) {
        isPaused = true;
        modalImg.src = unlock.img;
        modalTitle.innerText = `¡${unlock.title} Desbloqueado!`;
        modalDesc.innerText = unlock.desc;
        modalUnlock.classList.add('active');
    }

    function updateGalleryUI() {
        let count = 0;
        galleryUnlocks.forEach(unlock => {
            const card = document.getElementById(unlock.cardId);
            if (card) {
                if (level >= unlock.level || unlockedLevels.includes(unlock.level)) {
                    card.classList.remove('locked');
                    count++;
                } else {
                    card.classList.add('locked');
                }
            }
        });
        unlockedCountText.innerText = count;

        const nextUnlock = galleryUnlocks.find(u => level < u.level);
        if (nextUnlock) {
            nextUnlockLevelText.innerText = nextUnlock.level;
            const currentBase = nextUnlock.level - 2;
            const currentProgress = ((level - 1 - currentBase) / 1) * 100;
            progressFill.style.width = `${Math.min(100, Math.max(0, currentProgress))}%`;
        } else {
            progressFill.style.width = '100%';
            document.querySelector('.unlock-desc').innerText = '🏆 ¡Has desbloqueado todos los capibaras! Eres un verdadero maestro del relax.';
        }
    }

    function triggerConfetti() {
        const colors = ['#ff9f1c', '#ffbe0b', '#2ec4b6', '#4361ee', '#e63946', '#cfa886'];
        for (let i = 0; i < 80; i++) {
            const confetti = document.createElement('div');
            confetti.className = 'confetti-particle';
            confetti.style.left = `${Math.random() * 100}vw`;
            confetti.style.backgroundColor = colors[Math.floor(Math.random() * colors.length)];
            confetti.style.width = `${Math.random() * 8 + 6}px`;
            confetti.style.height = `${Math.random() * 8 + 6}px`;
            confetti.style.animationDelay = `${Math.random() * 0.5}s`;
            
            const drift = (Math.random() * 200 - 100) + 'px';
            confetti.style.setProperty('--drift', drift);

            document.body.appendChild(confetti);
            confetti.addEventListener('animationend', () => confetti.remove());
        }
    }

    function triggerLineClearAnimation() {
        boardCanvas.classList.add('pulse-glow');
        setTimeout(() => {
            boardCanvas.classList.remove('pulse-glow');
        }, 300);
    }

    function movePiece(dir) {
        if (!checkCollision(currentPiece.x + dir, currentPiece.y, currentPiece.matrix)) {
            currentPiece.x += dir;
            playMoveSound();
            return true;
        }
        return false;
    }

    // Standard game loop ticker
    function update(time = 0) {
        if (gameOver || isPaused) return;

        const deltaTime = time - lastTime;
        lastTime = time;

        dropCounter += deltaTime;
        if (dropCounter > dropInterval) {
            if (!softDrop()) {
                lockAndAdvance();
            }
        }

        draw();
        requestAnimationFrame(update);
    }

    // --- High-Fidelity Rendering Canvas Drawing ---
    function draw() {
        boardCtx.fillStyle = 'rgba(14, 14, 22, 0.95)';
        boardCtx.fillRect(0, 0, boardCanvas.width, boardCanvas.height);

        // Grid lines
        boardCtx.strokeStyle = GRID_COLOR;
        boardCtx.lineWidth = 0.5;
        for (let x = 0; x <= COLS; x++) {
            boardCtx.beginPath();
            boardCtx.moveTo(x * BLOCK_SIZE, 0);
            boardCtx.lineTo(x * BLOCK_SIZE, boardCanvas.height);
            boardCtx.stroke();
        }
        for (let y = 0; y <= ROWS; y++) {
            boardCtx.beginPath();
            boardCtx.moveTo(0, y * BLOCK_SIZE);
            boardCtx.lineTo(boardCanvas.width, y * BLOCK_SIZE);
            boardCtx.stroke();
        }

        // Draw shadow/ghost piece
        drawGhostPiece();

        // Draw static board grid blocks
        for (let r = 0; r < ROWS; r++) {
            for (let c = 0; c < COLS; c++) {
                if (grid[r][c]) {
                    drawBlock(boardCtx, c, r, grid[r][c]);
                }
            }
        }

        // Draw active falling piece
        if (currentPiece) {
            const m = currentPiece.matrix;
            for (let r = 0; r < m.length; r++) {
                for (let c = 0; c < m[r].length; c++) {
                    if (m[r][c]) {
                        drawBlock(boardCtx, currentPiece.x + c, currentPiece.y + r, currentPiece.color);
                    }
                }
            }
        }
    }

    function drawGhostPiece() {
        if (!currentPiece) return;
        let ghostY = currentPiece.y;
        while (!checkCollision(currentPiece.x, ghostY + 1, currentPiece.matrix)) {
            ghostY++;
        }

        const m = currentPiece.matrix;
        boardCtx.save();
        boardCtx.globalAlpha = 0.15;
        for (let r = 0; r < m.length; r++) {
            for (let c = 0; c < m[r].length; c++) {
                if (m[r][c]) {
                    drawBlock(boardCtx, currentPiece.x + c, ghostY + r, currentPiece.color, true);
                }
            }
        }
        boardCtx.restore();
    }

    function drawBlock(ctx, x, y, color, isGhost = false) {
        if (y < 0) return;

        const bx = x * BLOCK_SIZE;
        const by = y * BLOCK_SIZE;
        const radius = 6;

        ctx.save();

        ctx.beginPath();
        ctx.moveTo(bx + radius, by);
        ctx.lineTo(bx + BLOCK_SIZE - radius, by);
        ctx.quadraticCurveTo(bx + BLOCK_SIZE, by, bx + BLOCK_SIZE, by + radius);
        ctx.lineTo(bx + BLOCK_SIZE, by + BLOCK_SIZE - radius);
        ctx.quadraticCurveTo(bx + BLOCK_SIZE, by + BLOCK_SIZE, bx + BLOCK_SIZE - radius, by + BLOCK_SIZE);
        ctx.lineTo(bx + radius, by + BLOCK_SIZE);
        ctx.quadraticCurveTo(bx, by + BLOCK_SIZE, bx, by + BLOCK_SIZE - radius);
        ctx.lineTo(bx, by + radius);
        ctx.quadraticCurveTo(bx, by, bx + radius, by);
        ctx.closePath();

        if (isGhost) {
            ctx.strokeStyle = color;
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.restore();
            return;
        }

        const gradient = ctx.createLinearGradient(bx, by, bx + BLOCK_SIZE, by + BLOCK_SIZE);
        gradient.addColorStop(0, color);
        gradient.addColorStop(1, adjustColorBrightness(color, -30));
        ctx.fillStyle = gradient;
        ctx.fill();

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
        ctx.lineWidth = 1;
        ctx.stroke();

        if (isBlockImageLoaded) {
            ctx.globalAlpha = 0.55;
            ctx.drawImage(capyBlockImg, bx + 4, by + 4, BLOCK_SIZE - 8, BLOCK_SIZE - 8);
        } else {
            ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
            ctx.beginPath();
            ctx.arc(bx + BLOCK_SIZE/2, by + BLOCK_SIZE/2, BLOCK_SIZE/5, 0, Math.PI * 2);
            ctx.fill();
        }

        ctx.restore();
    }

    function adjustColorBrightness(hex, percent) {
        let R = parseInt(hex.substring(1, 3), 16);
        let G = parseInt(hex.substring(3, 5), 16);
        let B = parseInt(hex.substring(5, 7), 16);

        R = parseInt(R * (100 + percent) / 100);
        G = parseInt(G * (100 + percent) / 100);
        B = parseInt(B * (100 + percent) / 100);

        R = (R < 255) ? R : 255;
        G = (G < 255) ? G : 255;
        B = (B < 255) ? B : 255;

        R = (R > 0) ? R : 0;
        G = (G > 0) ? G : 0;
        B = (B > 0) ? B : 0;

        const rHex = ((R.toString(16).length === 1) ? "0" + R.toString(16) : R.toString(16));
        const gHex = ((G.toString(16).length === 1) ? "0" + G.toString(16) : G.toString(16));
        const bHex = ((B.toString(16).length === 1) ? "0" + B.toString(16) : B.toString(16));

        return "#" + rHex + gHex + bHex;
    }

    function drawHold() {
        holdCtx.fillStyle = 'rgba(14, 14, 22, 0.6)';
        holdCtx.fillRect(0, 0, holdCanvas.width, holdCanvas.height);
        document.querySelector('.hold-empty-text').style.display = holdPiece ? 'none' : 'block';

        if (holdPiece) {
            const m = holdPiece.matrix;
            const size = m.length;
            const boxSize = 20;
            const ox = (holdCanvas.width - size * boxSize) / 2;
            const oy = (holdCanvas.height - size * boxSize) / 2;

            for (let r = 0; r < size; r++) {
                for (let c = 0; c < m[r].length; c++) {
                    if (m[r][c]) {
                        drawSubBlock(holdCtx, ox + c * boxSize, oy + r * boxSize, boxSize, holdPiece.color);
                    }
                }
            }
        }
    }

    function drawNext() {
        nextCtx.fillStyle = 'rgba(14, 14, 22, 0.6)';
        nextCtx.fillRect(0, 0, nextCanvas.width, nextCanvas.height);

        if (nextPiece) {
            const m = nextPiece.matrix;
            const size = m.length;
            const boxSize = 20;
            const ox = (nextCanvas.width - size * boxSize) / 2;
            const oy = (nextCanvas.height - size * boxSize) / 2;

            for (let r = 0; r < size; r++) {
                for (let c = 0; c < m[r].length; c++) {
                    if (m[r][c]) {
                        drawSubBlock(nextCtx, ox + c * boxSize, oy + r * boxSize, boxSize, nextPiece.color);
                    }
                }
            }
        }
    }

    function drawSubBlock(ctx, bx, by, size, color) {
        const radius = 4;
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(bx + radius, by);
        ctx.lineTo(bx + size - radius, by);
        ctx.quadraticCurveTo(bx + size, by, bx + size, by + radius);
        ctx.lineTo(bx + size, by + size - radius);
        ctx.quadraticCurveTo(bx + size, by + size, bx + size - radius, by + size);
        ctx.lineTo(bx + radius, by + size);
        ctx.quadraticCurveTo(bx, by + size, bx, by + size - radius);
        ctx.lineTo(bx, by + radius);
        ctx.quadraticCurveTo(bx, by, bx + radius, by);
        ctx.closePath();

        const gradient = ctx.createLinearGradient(bx, by, bx + size, by + size);
        gradient.addColorStop(0, color);
        gradient.addColorStop(1, adjustColorBrightness(color, -20));
        ctx.fillStyle = gradient;
        ctx.fill();

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
        ctx.lineWidth = 0.5;
        ctx.stroke();
        ctx.restore();
    }

    function updateStatsUI() {
        scoreElement.innerText = score.toString().padStart(6, '0');
        levelElement.innerText = level;
        linesElement.innerText = lines;
        drawNext();
    }

    function resetGame() {
        grid = Array.from({ length: ROWS }, () => Array(COLS).fill(0));
        score = 0;
        level = 1;
        lines = 0;
        gameOver = false;
        isPaused = false;
        holdPiece = null;
        hasHeld = false;
        nextPiece = null;
        dropInterval = 1000;
        dropCounter = 0;
        lastTime = performance.now(); // Sync timer initial value
        
        spawnPiece();
        updateStatsUI();
        drawHold();
        updateGalleryUI();
    }

    // --- State Handlers ---
    function startGame() {
        initAudio();
        overlayStart.classList.remove('active');
        overlayPaused.classList.remove('active');
        overlayGameOver.classList.remove('active');
        
        resetGame();
        
        isPaused = false;
        gameOver = false;
        lastTime = performance.now(); // Highly important to prevent delta-time jumps
        requestAnimationFrame(update);

        if (!isMuted) {
            startSpaAmbientMusic();
        }
    }

    function togglePause() {
        if (gameOver || overlayStart.classList.contains('active')) return;

        isPaused = !isPaused;
        playSynthSound(250, 250, 0.15, 'triangle', 0.08);

        if (isPaused) {
            overlayPaused.classList.add('active');
            stopSpaAmbientMusic();
        } else {
            overlayPaused.classList.remove('active');
            lastTime = performance.now();
            requestAnimationFrame(update);
            if (!isMuted) {
                startSpaAmbientMusic();
            }
        }
    }

    function stopGame() {
        overlayGameOver.classList.add('active');
        finalScoreText.innerText = score;
        finalLevelText.innerText = level;
        playGameOverSound();
        stopSpaAmbientMusic();
    }

    // --- Controls Listeners ---
    document.addEventListener('keydown', e => {
        // Prevent default browser scrolling for control keys during active play
        const controlKeys = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ', 'Spacebar'];
        if (controlKeys.includes(e.key) && !isPaused && !gameOver) {
            e.preventDefault();
        }

        if (gameOver) return;

        if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
            togglePause();
            e.preventDefault();
            return;
        }

        if (isPaused) return;

        switch (e.key) {
            case 'ArrowLeft':
            case 'a':
            case 'A':
                movePiece(-1);
                break;
            case 'ArrowRight':
            case 'd':
            case 'D':
                movePiece(1);
                break;
            case 'ArrowDown':
            case 's':
            case 'S':
                softDrop();
                break;
            case 'ArrowUp':
            case 'x':
            case 'X':
                rotatePiece();
                break;
            case ' ':
                hardDrop();
                break;
            case 'c':
            case 'C':
            case 'Shift':
                performHold();
                e.preventDefault();
                break;
        }
        draw();
    });

    // Touch controls mappings
    mLeft.addEventListener('click', () => { if (!isPaused && !gameOver) { movePiece(-1); draw(); } });
    mRight.addEventListener('click', () => { if (!isPaused && !gameOver) { movePiece(1); draw(); } });
    mDown.addEventListener('click', () => { if (!isPaused && !gameOver) { softDrop(); draw(); } });
    mRotate.addEventListener('click', () => { if (!isPaused && !gameOver) { rotatePiece(); draw(); } });
    mHold.addEventListener('click', () => { if (!isPaused && !gameOver) { performHold(); draw(); } });
    mDrop.addEventListener('click', () => { if (!isPaused && !gameOver) { hardDrop(); draw(); } });

    // Overlay buttons click
    btnStart.addEventListener('click', startGame);
    btnResume.addEventListener('click', togglePause);
    btnRestart.addEventListener('click', startGame);

    // Mute/Unmute audio toggle
    btnMusic.addEventListener('click', () => {
        isMuted = !isMuted;
        initAudio();
        
        if (isMuted) {
            btnMusic.innerText = '🔇';
            btnMusic.classList.add('muted');
            stopSpaAmbientMusic();
        } else {
            btnMusic.innerText = '🎵';
            btnMusic.classList.remove('muted');
            startSpaAmbientMusic();
            playSynthSound(440, 880, 0.2, 'sine', 0.1);
        }
    });

    // Close unlock popup modal
    const closeUnlock = () => {
        modalUnlock.classList.remove('active');
        isPaused = false;
        lastTime = performance.now();
        requestAnimationFrame(update);
        if (!isMuted) {
            startSpaAmbientMusic();
        }
    };
    modalClose.addEventListener('click', closeUnlock);
    modalBtnOk.addEventListener('click', closeUnlock);

    // Rules popup handlers
    btnRules.addEventListener('click', () => {
        isPaused = true;
        stopSpaAmbientMusic();
        modalRules.classList.add('active');
    });

    const closeRules = () => {
        modalRules.classList.remove('active');
        if (!gameOver && !overlayStart.classList.contains('active')) {
            isPaused = false;
            lastTime = performance.now();
            requestAnimationFrame(update);
            if (!isMuted) {
                startSpaAmbientMusic();
            }
        }
    };
    rulesClose.addEventListener('click', closeRules);
    rulesBtnOk.addEventListener('click', closeRules);

    // Initial grid state drawing
    draw();
    updateGalleryUI();
});
