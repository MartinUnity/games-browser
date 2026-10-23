// NEON RACER - game16
// Music and SFX for endless neon runner

const Audio = {
  ctx: null,
  music: null,
  sfxGain: null,
  firstGesture() {
    if (!this.ctx) {
      this.ctx = new AudioContext();
      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0;
      this.sfxGain.connect(this.ctx.destination);
    }
    this.ctx.resume().then(() => {
      this.music = new Audio(this.ctx, "../assets/audio/dungeon.mp3");
      this.music.play();
    });
  },
  playMusic() {
    if (this.music) this.music.play();
  },
  pauseMusic() {
    if (this.music) this.music.pause();
  },
  stopMusic() {
    if (this.music) this.music.stop();
  },
  init() {
    if (!this.ctx) {
      this.ctx = new AudioContext();
      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0;
      this.sfxGain.connect(this.ctx.destination);
    }
  },
};

function firstGesture() {
  Audio.firstGesture();
}

function toggleMute() {
  const btn = document.getElementById("mute-btn");
  if (btn) {
    btn.classList.toggle("off");
  }
}

function isMuted() {
  const btn = document.getElementById("mute-btn");
  return btn && btn.classList.contains("off");
}