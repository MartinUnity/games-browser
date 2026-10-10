const Render = {
    canvas: null,
    ctx: null,

    init() {
        this.canvas = document.getElementById('stage');
        this.ctx = this.canvas.getContext('2d');
    },

    clear() {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    },

    drawPlayer(player) {
        this.ctx.fillStyle = '#00ff00';
        this.ctx.beginPath();
        this.ctx.arc(player.x, player.y, player.radius, 0, Math.PI * 2);
        this.ctx.fill();

        // Draw aim line
        if (player.isAiming) {
            this.ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
            this.ctx.setLineDash([5, 5]);
            this.ctx.beginPath();
            this.ctx.moveTo(player.x, player.y);
            const angle = player.angle * Math.PI / 180;
            const length = 100;
            const targetX = player.x + Math.cos(angle) * length;
            const targetY = player.y + Math.sin(angle) * length;
            this.ctx.lineTo(targetX, targetY);
            this.ctx.stroke();
            this.ctx.setLineDash([]);
        }
    },

    drawTargets(targets) {
        this.ctx.fillStyle = '#e94560';
        targets.forEach(t => {
            this.ctx.beginPath();
            this.ctx.arc(t.x, t.y, t.radius, 0, Math.PI * 2);
            this.ctx.fill();
        });
    },

    drawProjectiles(projectiles) {
        this.ctx.fillStyle = '#fff';
        projectiles.forEach(p => {
            this.ctx.beginPath();
            this.ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
            this.ctx.fill();
        });
    },

    drawUI(score, ammo) {
        document.getElementById('score').innerText = `Score: ${score}`;
        document.getElementById('ammo').innerText = `Ammo: ${ammo}`;
    }
};
