/**
 * sounds.js - Sound System
 * Background music = streamed MP3 files (HTMLAudioElement, audible even with the
 *   iOS hardware mute switch on). Spin-rattle & winner fanfare = Web Audio API.
 */

const SoundSystem = (() => {
  let audioCtx = null;
  let masterGain = null;
  let rattleGain = null;
  let sfxGain = null;   // Separate node for winner sound (never faded out)
  let rattleTimer = null;

  function getCtx() {
    if (!audioCtx) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      masterGain = audioCtx.createGain();
      masterGain.gain.value = 1.0;
      masterGain.connect(audioCtx.destination);

      rattleGain = audioCtx.createGain();
      rattleGain.gain.value = 0.4;
      rattleGain.connect(masterGain);

      // SFX gain is independent — winner sound always audible
      sfxGain = audioCtx.createGain();
      sfxGain.gain.value = 0.85;
      sfxGain.connect(masterGain);
    }
    if (audioCtx.state === 'suspended') audioCtx.resume();
    return audioCtx;
  }

  // ─── Rattle Sounds ─────────────────────────────────────────────────────────
  function playWoodenClick(time, ctx) {
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.04), ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.008));
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filt = ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.value = 380 + Math.random() * 180;
    filt.Q.value = 2.5;
    src.connect(filt);
    filt.connect(rattleGain);
    src.start(time);
  }

  function playDigitalBeep(time, ctx) {
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = 'square';
    osc.frequency.value = 420 + Math.random() * 200;
    env.gain.setValueAtTime(0.14, time);
    env.gain.exponentialRampToValueAtTime(0.001, time + 0.04);
    osc.connect(env); env.connect(rattleGain);
    osc.start(time); osc.stop(time + 0.045);
  }

  function playFuturisticSweep(time, ctx) {
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = 'sawtooth';
    const base = 750 + Math.random() * 400;
    osc.frequency.setValueAtTime(base, time);
    osc.frequency.exponentialRampToValueAtTime(base * 0.5, time + 0.07);
    env.gain.setValueAtTime(0.1, time);
    env.gain.exponentialRampToValueAtTime(0.001, time + 0.08);
    osc.connect(env); env.connect(rattleGain);
    osc.start(time); osc.stop(time + 0.09);
  }

  function playClick(time, ctx) {
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.012), ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = i < 3 ? 0.9 : (Math.random() * 2 - 1) * Math.exp(-i * 0.6);
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.connect(rattleGain);
    src.start(time);
  }

  function playMinimalClick(time, ctx) {
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = 'sine'; osc.frequency.value = 1100;
    env.gain.setValueAtTime(0.05, time);
    env.gain.exponentialRampToValueAtTime(0.001, time + 0.022);
    osc.connect(env); env.connect(rattleGain);
    osc.start(time); osc.stop(time + 0.025);
  }

  function playBubble(time, ctx) {
    // Underwater bubble: rising sine + noise burst
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    const filt = ctx.createBiquadFilter();
    filt.type = 'bandpass'; filt.frequency.value = 400; filt.Q.value = 5;
    osc.type = 'sine';
    osc.frequency.setValueAtTime(200 + Math.random() * 150, time);
    osc.frequency.exponentialRampToValueAtTime(400 + Math.random() * 200, time + 0.08);
    env.gain.setValueAtTime(0, time);
    env.gain.linearRampToValueAtTime(0.18, time + 0.01);
    env.gain.exponentialRampToValueAtTime(0.001, time + 0.09);
    osc.connect(filt); filt.connect(env); env.connect(rattleGain);
    osc.start(time); osc.stop(time + 0.1);
  }

  function playMinecraftClick(time, ctx) {
    // Minecraft "stone" sound: short noise, filtered
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.055), ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.012));
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filt = ctx.createBiquadFilter();
    filt.type = 'lowpass'; filt.frequency.value = 800; filt.Q.value = 0.5;
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.22, time);
    env.gain.exponentialRampToValueAtTime(0.001, time + 0.055);
    src.connect(filt); filt.connect(env); env.connect(rattleGain);
    src.start(time);
  }

  function playMarioClick(time, ctx) {
    // Mario "tick": short high square blip
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(880, time);
    osc.frequency.exponentialRampToValueAtTime(440, time + 0.03);
    env.gain.setValueAtTime(0.12, time);
    env.gain.exponentialRampToValueAtTime(0.001, time + 0.04);
    osc.connect(env); env.connect(rattleGain);
    osc.start(time); osc.stop(time + 0.045);
  }

  function getRattleFn(type) {
    return { wooden: playWoodenClick, digital: playDigitalBeep, futuristic: playFuturisticSweep,
             click: playClick, minimalistic: playMinimalClick, bubble: playBubble,
             minecraft: playMinecraftClick, mario: playMarioClick }[type] || playWoodenClick;
  }

  let currentRattleType = 'wooden';
  let currentRattleSpeed = 1;

  function startRattle(type, speed) {
    currentRattleType = type || currentRattleType;
    currentRattleSpeed = speed || 1;
    stopRattle();
    const ctx = getCtx();
    const fn = getRattleFn(currentRattleType);

    function scheduleNext() {
      const interval = Math.max(0.03, 0.15 * (1 / Math.max(currentRattleSpeed, 0.1)));
      fn(ctx.currentTime + 0.01, ctx);
      rattleTimer = setTimeout(scheduleNext, interval * 1000);
    }
    scheduleNext();
  }

  function stopRattle() {
    if (rattleTimer) { clearTimeout(rattleTimer); rattleTimer = null; }
  }

  // ─── Tone Utilities (used by the winner fanfare) ───────────────────────────
  function noteToFreq(semitone, rootHz) { return rootHz * Math.pow(2, semitone / 12); }

  function scheduleNote(ctx, gain, freq, t, dur, wave, vol) {
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = wave || 'sine';
    osc.frequency.value = freq;
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(vol || 0.18, t + 0.02);
    env.gain.setValueAtTime(vol || 0.18, t + dur * 0.75);
    env.gain.linearRampToValueAtTime(0, t + dur);
    osc.connect(env); env.connect(gain);
    osc.start(t); osc.stop(t + dur + 0.05);
  }

  function setRattleVolume(vol) { if (rattleGain) rattleGain.gain.value = vol; }

  // ─── Winner Sound (uses sfxGain — NEVER faded) ─────────────────────────────
  function playWinnerSound() {
    const ctx = getCtx();
    const now = ctx.currentTime;
    const notes = [0, 4, 7, 12, 16, 19, 24];
    const root = 261.63;
    notes.forEach((n, i) => {
      scheduleNote(ctx, sfxGain, noteToFreq(n, root), now + i * 0.11, 0.4, 'triangle', 0.28);
      // Harmony
      if (i < 4) scheduleNote(ctx, sfxGain, noteToFreq(n + 7, root), now + i * 0.11 + 0.05, 0.3, 'sine', 0.10);
    });
  }

  // ─── Background Music: streamed MP3 (preset) or uploaded file ───────────────
  // One HTMLAudioElement. HTMLMediaElement playback is NOT silenced by the iOS
  // hardware mute switch (unlike Web Audio), so the music is actually audible.
  let customAudio = null;
  let warmAudio = null;   // pre-fetches the selected track so spin starts instantly

  function playAudioSrc(src, volume) {
    volume = volume === undefined ? 0.6 : volume;
    stopCustomMusic();
    // NOTE: no crossOrigin — plain media playback works cross-origin without CORS.
    customAudio = new Audio(src);
    customAudio.loop = true;
    customAudio.preload = 'auto';
    customAudio.volume = Math.max(0, Math.min(1, volume));
    const p = customAudio.play();
    if (p && typeof p.catch === 'function') {
      p.catch((err) => {
        console.warn('[Drehrad] Audio konnte nicht starten:', err && err.message ? err.message : err);
        // Retry once on the next user gesture (covers strict autoplay policies)
        const retry = () => { if (customAudio) customAudio.play().catch(() => {}); };
        document.addEventListener('pointerdown', retry, { once: true, passive: true });
        document.addEventListener('keydown', retry, { once: true });
      });
    }
  }

  // Stream a remote MP3 by URL (background-music presets)
  function playStreamMusic(url, volume) { playAudioSrc(url, volume); }

  // Play a user-uploaded File
  function playCustomMusic(file, volume) { playAudioSrc(URL.createObjectURL(file), volume); }

  // Warm the browser cache for the chosen preset so playback is immediate on spin
  function preloadStream(url) {
    try {
      if (!url) { warmAudio = null; return; }
      warmAudio = new Audio();
      warmAudio.preload = 'auto';
      warmAudio.src = url;
      warmAudio.load();
    } catch (e) { warmAudio = null; }
  }

  function stopCustomMusic() {
    if (customAudio) { customAudio.pause(); customAudio = null; }
  }

  function setCustomMusicVolume(vol) { if (customAudio) customAudio.volume = Math.max(0, Math.min(1, vol)); }

  // True while a background-music track is actively sounding (used for the
  // "keep music running across spins" / endless-loop behaviour).
  function isMusicPlaying() { return !!(customAudio && !customAudio.paused && !customAudio.ended); }

  function fadeOutCustomMusic(fadeTime) {
    fadeTime = fadeTime === undefined ? 1.5 : fadeTime;
    if (!customAudio) return;
    const startVol = customAudio.volume;
    const steps = 30;
    let step = 0;
    const iv = setInterval(() => {
      step++;
      if (customAudio) customAudio.volume = Math.max(0, startVol * (1 - step / steps));
      if (step >= steps) { clearInterval(iv); stopCustomMusic(); }
    }, (fadeTime * 1000) / steps);
  }

  // ─── Winner Sound: MP3 decoded into a Web-Audio buffer ──────────────────────
  // Played via the (already unlocked) AudioContext, so it needs NO per-play user
  // gesture — it fires ONLY at the result and is NEVER triggered/primed at spin
  // start. Falls back to the built-in fanfare if the file can't be loaded/decoded.
  let winnerBuffer = null;
  let winnerLoading = false;

  function decodeAudio(ctx, arrayBuffer) {
    return new Promise((resolve, reject) => {
      const p = ctx.decodeAudioData(arrayBuffer, resolve, reject);
      if (p && typeof p.then === 'function') p.then(resolve, reject);
    });
  }

  // Fetch + decode the winner MP3 once (call after the first user gesture).
  function loadWinnerSound(url) {
    if (!url || winnerBuffer || winnerLoading) return;
    winnerLoading = true;
    const ctx = getCtx();
    fetch(url)
      .then(r => r.arrayBuffer())
      .then(buf => decodeAudio(ctx, buf))
      .then(decoded => { winnerBuffer = decoded; winnerLoading = false; })
      .catch(err => {
        winnerLoading = false;
        console.warn('[Drehrad] Gewinner-Sound nicht ladbar → Fanfare:', err && err.message ? err.message : err);
      });
  }

  // Play at the result. Uses the decoded MP3 if ready, else the built-in fanfare.
  function playWinner(volume) {
    if (!winnerBuffer || !audioCtx) { playWinnerSound(); return; }
    try {
      const ctx = getCtx();
      const src = ctx.createBufferSource();
      src.buffer = winnerBuffer;
      const g = ctx.createGain();
      g.gain.value = volume === undefined ? 0.9 : Math.max(0, Math.min(1, volume));
      src.connect(g); g.connect(masterGain);
      src.start();
    } catch (e) {
      playWinnerSound();
    }
  }

  // ─── iOS / Cross-browser Audio Unlock ────────────────────────────────────
  // Must be called synchronously inside a user-gesture event handler.
  // Creates AudioContext early and plays a silent buffer to fully unlock iOS Safari.
  function unlock() {
    const ctx = getCtx(); // creates context + gain nodes if not yet done
    if (!ctx) return;
    // Play a 1-frame silent buffer — the browser requires this to fully unlock
    try {
      const buf = ctx.createBuffer(1, 1, ctx.sampleRate);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.connect(ctx.destination);
      src.start(0);
    } catch (e) {}
  }

  return {
    unlock,
    startRattle, stopRattle, setRattleVolume,
    playWinnerSound, loadWinnerSound, playWinner,
    playStreamMusic, playCustomMusic, preloadStream, isMusicPlaying,
    stopCustomMusic, setCustomMusicVolume, fadeOutCustomMusic,
    resume() { if (audioCtx) audioCtx.resume(); }
  };
})();
