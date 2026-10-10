const G = {
    player: { x: 50, y: 550, radius: 15, angle: -45, isAiming: false },
    targets: [],
    projectiles: [],
    score: 0,
    ammo: 5,
    levelIdx: 0,
    gravity: 0.2,
    running: false,
    lastTime: 0
};

const Game = {
    init() {
        Render.init();
        this.setupListeners();
        this.loadLevel(0);
    },

    setupListeners() {
        document.getElementById('start-btn').addEventListener('click', () => this.start());
        document.getElementById('restart-btn').addEventListener('click', () => this.start());

        window.addEventListener('keydown', (e) => {
            if (!G.running) return;
            if (e.key === 'ArrowLeft') G.player.angle -= 5;
            if (e.key === 'ArrowRight') G.player.angle += 5;
            if (e.key === ' ' || e.key === 'Enter') this.shoot();
        });

        // Mouse aiming
        window.addEventListener('mousemove', (e) => {
            if (!G.running) return;
            const rect = Render.canvas.getBoundingClientRect();
            const mouseX = e.clientX - rect.left;
            const mouseY = e.clientY - rect.top;
            const dx = mouseX - G.player.x;
            const dy = mouseY - G.player.y;
            G.player.angle = Math.atan2(dy, dx) * 180 / Math.PI;
            G.player.isAiming = true;
        });

        window.addEventListener('mousedown', () => {
            if (G.running) this.shoot();
        });
    },

    loadLevel(idx) {
        if (idx >= LEVELS.length) {
            this.gameOver();
            return;
        }
        G.levelIdx = idx;
        const level = LEVELS[idx];
        G.targets = JSON.parse(JSON.stringify(level.targets));
        G.gravity = level.gravity;
        G.ammo = 5 + (idx * 2);
        G.score = 0;
        G.projectiles = [];
        G.player.x = 50;
        G.player.y = 550;
    },

    start() {
        Audio.init();
        Audio.playMusic();
        this.loadLevel(0);
        G.running = true;
        document.getElementById('menu').style.display = 'none';
        document.getElementById('game-over').style.display = 'none';
        requestAnimationFrame((t) => this.loop(t));
    },

    shoot() {
        if (G.ammo <= 0 || G.projectiles.length > 0) return;

        G.ammo--;
        Audio.playSound('shoot');

        const angle = G.player.angle * Math.PI / 180;
        const power = 15;
        G.projectiles.push({
            x: G.player.x,
            y: G.player.y,
            vx: Math.cos(angle) * power,
            vy: Math.sin(angle) * power,
            radius: 5
        });
    },

    loop(timestamp) {
        if (!G.running) return;

        const dt = Math.min((timestamp - G.lastTime) / 16, 1);
        G.lastTime = timestamp;

        this.update(dt);
        this.draw();

        requestAnimationFrame((t) => this.loop(t));
    },

    update(dt) {
        // Update projectiles
        for (let i = G.projectiles.length - 1; i >= 0; i--) {
            const p = G.projectiles[i];
            p.x += p.vx;
            p.y += p.vy;
            p.vy += G.gravity;

            // Collision with targets
            for (let j = G.targets.length - 1; j >= 0; j--) {
                const t = G.targets[j];
                const dx = p.x - t.x;
                const dy = p.y - t.y;
                const dist = Math.sqrt(dx * dx + dy * dy);

                if (dist < p.radius + t.radius) {
                    G.targets.splice(j, 1);
                    G.projectiles.splice(i, 1);
                    G.score += 100;
                    Audio.playSound('hit');
                    if (G.targets.length === 0) {
                        this.nextLevel();
                    }
                    break;
                }
            }

            // Remove off-screen projectiles
            if (p && (p.x < 0 || p.x > 960 || p.y < 0 || p.y > 600 || p.y > 600)) {
                G.projectiles.splice(i, 1);
                if (G.projectiles.length === 0 && G.ammo === 0 && G.targets.length > 0) {
                    this.gameOver();
                }
            }
        }

        // Check ammo depletion and no projectiles
        if (G.ammo === 0 && G.projectiles.length === 0 && G.targets.length > 0) {
            this.gameOver();
        }
    },

    nextLevel() {
        this.loadLevel(G.levelIdx + 1);
    },

    gameOver() {
        G.running = false;
        document.getElementById('game-over').style.display = 'flex';
        document.getElementById('final-score').innerText = `Score: ${G.score}`;
    },

    draw() {
        Render.clear();
        Render.drawPlayer(G.player);
        Render.drawTargets(G.targets);
        Render.drawProjectiles(G.projectiles);
        Render.drawUI(G.score, G.ammo);
    }
};

window.onload = () => Game.init();
