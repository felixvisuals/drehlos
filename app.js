/**
 * app.js - Main application logic
 */

(function () {
  'use strict';

  let state = Presets.load();
  let customMusicFile = null;
  let customBgObjectUrl = null;
  let isMusicActive = false;
  let playingMusicId = null;   // which track is currently sounding (for endless playback)

  // ──────────────────────────────────────────────────────────────────────────
  //  GEWINNER-SOUND (ertönt, wenn eine Person ausgelost wurde)
  //  Lokale Datei (zuverlässig auch auf iPad – kein Netz/CORS nötig). Zum Tauschen
  //  einfach 'winner-sound.mp3' im Ordner ersetzen oder hier eine eigene URL eintragen.
  //  Quelle: https://cdn.prod.website-files.com/6a38f593feb0e8f6db9427a3/6a3925b4d56b071a06066dad_Notification.mp3
  //  Leer ('') lassen = eingebaute Fanfare.
  const WINNER_SOUND_URL = 'winner-sound.mp3';
  // ──────────────────────────────────────────────────────────────────────────

  // ── Audio unlock: must fire inside the very first user-gesture handler ───────
  let audioUnlocked = false;
  function tryUnlockAudio() {
    if (audioUnlocked) return;
    audioUnlocked = true;
    SoundSystem.unlock();
    // Decode the winner MP3 now (well before any result) so it can play via Web
    // Audio at the result without a per-play gesture — and never at spin start.
    if (WINNER_SOUND_URL) SoundSystem.loadWinnerSound(WINNER_SOUND_URL);
  }
  document.addEventListener('touchstart',  tryUnlockAudio, { passive: true, once: true });
  document.addEventListener('touchend',    tryUnlockAudio, { passive: true, once: true });
  document.addEventListener('pointerdown', tryUnlockAudio, { passive: true, once: true });
  document.addEventListener('click',       tryUnlockAudio, { once: true });
  document.addEventListener('keydown',     tryUnlockAudio, { once: true });

  // ── Background-music presets: streamed MP3s + small Pixabay credit ───────────
  const TRACKS = {
    carneval:  { url: 'https://cdn.prod.website-files.com/6a38f593feb0e8f6db9427a3/6a38f631a063c28742f5611c_Carnaval.mp3',                                                          credit: 'Music by Alec Koff from Pixabay' },
    positive:  { url: 'https://cdn.prod.website-files.com/6a38f593feb0e8f6db9427a3/6a38fa67da8cdfb73e691dd3_kontraa-water-afro-pop-music-445661.mp3',                                credit: 'Music by Kontraa Music from Pixabay' },
    jazz:      { url: 'https://cdn.prod.website-files.com/6a38f593feb0e8f6db9427a3/6a38fb9d3dd37c2b9ceca7d0_denis-pavlov-music-cozy-relax-jazz-podcast-coffee-ambiance-271621.mp3', credit: 'Music by Denis Pavlov from Pixabay' },
    showman:   { url: 'https://cdn.prod.website-files.com/6a38f593feb0e8f6db9427a3/6a38fa68203210528092333c_sigmamusicart-jazz-lounge-relaxing-background-music-537739.mp3',         credit: 'Music by Mikhail Smusev from Pixabay' },
    spanish:   { url: 'https://cdn.prod.website-files.com/6a38f593feb0e8f6db9427a3/6a38fa6850b45cba4658954a_the_mountain-spanish-487017.mp3',                                        credit: 'Music by Dmitrii Kolesnikov from Pixabay' },
    latin:     { url: 'https://cdn.prod.website-files.com/6a38f593feb0e8f6db9427a3/6a38fa68af0419a14459a5f5_the_mountain-latin-487015.mp3',                                          credit: 'Music by Dmitrii Kolesnikov from Pixabay' },
    accordion: { url: 'https://cdn.prod.website-files.com/6a38f593feb0e8f6db9427a3/6a38fa683dd37c2b9cebcce0_ridvan-selli-the-squeeze-of-romance-364436.mp3',                         credit: 'Music by Rıdvan Selli from Pixabay' },
    summer:    { url: 'https://cdn.prod.website-files.com/6a38f593feb0e8f6db9427a3/6a38fa68feb11fdc960039ee_solarflex-summer-515508.mp3',                                            credit: 'Music by SolarFLEX from Pixabay' },
    wonder:    { url: 'https://cdn.prod.website-files.com/6a38f593feb0e8f6db9427a3/6a38fe651e1c5a2daf0f16ae_geoffharvey-nikitax27s-waltz-166896.mp3',                                credit: 'Music by Geoff Harvey from Pixabay' },
    relax:     { url: 'https://cdn.prod.website-files.com/6a38f593feb0e8f6db9427a3/6a38fa6845f1e7a5cb8b797a_universebellayu-zhou-bei-la-888hz-gentle-solfeggio-for-fortune-451212.mp3', credit: 'Music by UniverseBella宇宙貝拉 from Pixabay' },
  };
  const TRACK_IDS = Object.keys(TRACKS);
  const VALID_MUSIC = new Set(['none', 'random', 'upload', ...TRACK_IDS]);

  const $ = id => document.getElementById(id);
  const body = document.body;

  // Sidebars
  const namesPanel = $('names-panel');
  const settingsPanel = $('settings-panel');
  const toggleNamesBtn = $('toggle-names-panel');
  const toggleSettingsBtn = $('toggle-settings-panel');
  const drawerBackdrop = $('drawer-backdrop');

  // Names panel
  const namesTextarea = $('names-textarea');
  const loadTxtBtn = $('load-txt-btn');
  const loadTxtInput = $('load-txt-input');
  const namesChecklist = $('names-checklist');
  const activeCount = $('active-count');
  const removeWinnerToggle = $('remove-winner-toggle');
  const selectAllBtn = $('select-all-btn');

  // Settings
  const spinDurationSlider = $('spin-duration');
  const spinDurationVal = $('spin-duration-val');
  const musicSelect = $('music-select');
  const musicVolumeSlider = $('music-volume');
  const musicVolumeVal = $('music-volume-val');
  const musicCredit = $('music-credit');
  const fadeOnResultToggle = $('fade-on-result');
  const winnerSoundToggle = $('winner-sound-toggle');
  const uploadMusicBtn = $('upload-music-btn');
  const uploadMusicInput = $('upload-music-input');
  const rattleToggle = $('rattle-toggle');
  const rattleTypeSelect = $('rattle-type');
  const themeSelect = $('theme-select');
  const bgSelect = $('bg-select');
  const uploadBgBtn = $('upload-bg-btn');
  const uploadBgInput = $('upload-bg-input');

  // Preset buttons
  const savePresetBtn = $('save-preset-btn');
  const loadPresetBtn = $('load-preset-btn');
  const loadPresetInput = $('load-preset-input');
  const exportPresetBtn = $('export-preset-btn');

  // Winner modal
  const winnerModal = $('winner-modal');
  const winnerNameEl = $('winner-name');
  const winnerSubtitleEl = $('winner-subtitle');
  const keepBtn = $('keep-btn');
  const removeBtn = $('remove-btn');
  const closeModalBtn = $('close-modal-btn');

  // Preset modal
  const presetModal = $('preset-modal');
  const presetNameInput = $('preset-name-input');
  const presetIncludeNames = $('preset-include-names');
  const presetIncludeSettings = $('preset-include-settings');
  const presetConfirmBtn = $('preset-confirm-btn');
  const presetCancelBtn = $('preset-cancel-btn');

  const wheelCanvas = $('wheel-canvas');

  // ─── Responsive Drawer Logic (phones + iPads in portrait) ─────────────────────
  // ≤1024px → side panels are overlay drawers (single-open, backdrop, ×-close) so
  // they never squeeze, overlap, or hide the wheel. ≥1025px → docked side-by-side.
  const mqDrawer = window.matchMedia('(max-width: 1024px)');
  function isDrawerMode() { return mqDrawer.matches; }
  function isOpen(panel) { return !panel.classList.contains('collapsed'); }
  function setPanel(panel, open) { panel.classList.toggle('collapsed', !open); }

  function syncPanels() {
    const namesOpen = isOpen(namesPanel);
    const settingsOpen = isOpen(settingsPanel);
    body.classList.toggle('names-open', namesOpen);
    body.classList.toggle('settings-open', settingsOpen);
    body.classList.toggle('drawer-open', isDrawerMode() && (namesOpen || settingsOpen));
    toggleNamesBtn.textContent = namesOpen ? '❮' : '❯';
    toggleSettingsBtn.textContent = settingsOpen ? '❯' : '❮';
  }

  let wheelResizeT = null;
  function scheduleWheelResize() {
    clearTimeout(wheelResizeT);
    // Wait out the slide/width transition, then refit the canvas to the new space
    wheelResizeT = setTimeout(() => Wheel.resize && Wheel.resize(), 320);
  }

  function openPanel(which) {
    const panel = which === 'names' ? namesPanel : settingsPanel;
    const other = which === 'names' ? settingsPanel : namesPanel;
    setPanel(panel, true);
    if (isDrawerMode()) setPanel(other, false);   // single-open → never two overlapping drawers
    syncPanels();
    scheduleWheelResize();
  }
  function closePanel(which) {
    setPanel(which === 'names' ? namesPanel : settingsPanel, false);
    syncPanels();
    scheduleWheelResize();
  }
  function togglePanel(which) {
    const panel = which === 'names' ? namesPanel : settingsPanel;
    isOpen(panel) ? closePanel(which) : openPanel(which);
  }
  function closeAllDrawers() {
    setPanel(namesPanel, false);
    setPanel(settingsPanel, false);
    syncPanels();
  }

  function onBreakpointChange() {
    if (isDrawerMode()) {
      // Entering overlay mode: never leave two drawers overlapping
      if (isOpen(namesPanel) && isOpen(settingsPanel)) setPanel(settingsPanel, false);
    } else {
      // Entering docked mode: both panels visible side-by-side
      setPanel(namesPanel, true);
      setPanel(settingsPanel, true);
    }
    syncPanels();
    scheduleWheelResize();
  }

  // ─── Music helpers ────────────────────────────────────────────────────────────
  function updateMusicCredit(id) {
    if (!musicCredit) return;
    const t = TRACKS[id];
    if (t) musicCredit.textContent = t.credit;
    else if (id === 'random') musicCredit.textContent = 'Zufälliger Titel · Musik von Pixabay';
    else musicCredit.textContent = '';   // none / upload
  }
  function preloadSelectedMusic(id) {
    const t = TRACKS[id];
    if (t) SoundSystem.preloadStream(t.url);
  }
  function startSelectedMusic() {
    const music = state.settings.music;
    if (!music || music === 'none') return;

    // Endless playback: if music is already running and the selection is still
    // compatible, let it keep playing across spins instead of restarting.
    if (SoundSystem.isMusicPlaying() && playingMusicId !== null) {
      if (music === 'random' ||
          music === playingMusicId ||
          (music === 'upload' && playingMusicId === 'upload')) {
        isMusicActive = true;
        return;
      }
    }

    isMusicActive = true;
    if (music === 'upload') {
      if (customMusicFile) { SoundSystem.playCustomMusic(customMusicFile, state.settings.musicVolume); playingMusicId = 'upload'; }
      else { isMusicActive = false; playingMusicId = null; }
      return;
    }
    let id = music;
    if (music === 'random') {
      id = TRACK_IDS[Math.floor(Math.random() * TRACK_IDS.length)];
      updateMusicCredit(id);   // reflect the actually-playing track
    }
    const track = TRACKS[id];
    if (track) { SoundSystem.playStreamMusic(track.url, state.settings.musicVolume); playingMusicId = id; }
    else { isMusicActive = false; playingMusicId = null; }
  }

  // ─── Init ────────────────────────────────────────────────────────────────────
  function init() {
    Wheel.init(wheelCanvas);
    applyState();
    bindEvents();
    Wheel.onSpinStart(() => onSpinStart());
    Wheel.onSpinEnd((winner) => onSpinEnd(winner));
    window._onWheelTick = (speed) => {
      if (state.settings.rattleEnabled) {
        SoundSystem.startRattle(state.settings.rattleType, speed);
      }
    };
    // Initial panel state
    if (isDrawerMode()) {
      // Overlay mode: both closed so the wheel is fully visible…
      setPanel(namesPanel, false);
      setPanel(settingsPanel, false);
      // …but open the names drawer for first-time users (no names yet) for discoverability
      if (!state.names || state.names.length === 0) setPanel(namesPanel, true);
    } else {
      setPanel(namesPanel, true);
      setPanel(settingsPanel, true);
    }
    syncPanels();
  }

  // ─── Apply full state ─────────────────────────────────────────────────────
  function applyState() {
    applyTheme(state.settings.theme);
    themeSelect.value = state.settings.theme;

    applyBackground(state.settings.background, state.settings.customBgUrl);
    bgSelect.value = state.settings.background || 'dots';

    namesTextarea.value = state.names.join('\n');

    spinDurationSlider.value = state.settings.spinDuration;
    spinDurationVal.textContent = state.settings.spinDuration + 's';
    Wheel.setSpinDuration(state.settings.spinDuration * 1000);

    // Migrate any obsolete music id (e.g. old procedural 'upbeat') to a valid one
    if (!VALID_MUSIC.has(state.settings.music)) state.settings.music = 'none';
    musicSelect.value = state.settings.music;
    musicVolumeSlider.value = Math.round(state.settings.musicVolume * 100);
    musicVolumeVal.textContent = Math.round(state.settings.musicVolume * 100) + '%';
    fadeOnResultToggle.checked = state.settings.fadeOnResult;
    winnerSoundToggle.checked = state.settings.winnerSoundEnabled !== false;
    uploadMusicBtn.style.display = state.settings.music === 'upload' ? 'inline-flex' : 'none';
    updateMusicCredit(state.settings.music);
    preloadSelectedMusic(state.settings.music);

    rattleToggle.checked = state.settings.rattleEnabled;
    rattleTypeSelect.value = state.settings.rattleType;

    removeWinnerToggle.checked = state.settings.removeWinner;

    rebuildChecklist();
    updateActiveCount();
    updateWheel();
  }

  // ─── Theme ──────────────────────────────────────────────────────────────────
  function applyTheme(theme) {
    body.setAttribute('data-theme', theme);
    Wheel.redraw();
  }

  // ─── Background ─────────────────────────────────────────────────────────────
  function applyBackground(bg, customUrl) {
    const appEl = $('app');
    appEl.classList.remove('bg-dots','bg-grid','bg-solid','bg-dark','bg-circuit','bg-custom');
    if (bg === 'custom' && customUrl) {
      appEl.classList.add('bg-custom');
      appEl.style.setProperty('--custom-bg', `url("${customUrl}")`);
    } else {
      appEl.style.removeProperty('--custom-bg');
      if (bg) appEl.classList.add('bg-' + bg);
    }
  }

  // Read an uploaded image, downscale very large ones, and store it as a
  // self-contained data URL so it shows on every theme AND is included when a
  // preset is exported (a blob: URL would not survive export/reload).
  function setBackgroundFromFile(file) {
    const reader = new FileReader();
    reader.onerror = () => alert('Bild konnte nicht geladen werden.');
    reader.onload = (ev) => {
      const img = new Image();
      img.onerror = () => alert('Bild konnte nicht geladen werden.');
      img.onload = () => {
        const maxDim = 1920;
        let w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
        if (Math.max(w, h) > maxDim) {
          const s = maxDim / Math.max(w, h);
          w = Math.round(w * s); h = Math.round(h * s);
        }
        let dataUrl;
        try {
          const c = document.createElement('canvas');
          c.width = w; c.height = h;
          c.getContext('2d').drawImage(img, 0, 0, w, h);
          // Keep PNG (transparency); re-encode everything else as JPEG to stay small
          dataUrl = /png/i.test(file.type) ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', 0.85);
        } catch (err) {
          dataUrl = ev.target.result;   // fallback to the raw data URL
        }
        state.settings.background = 'custom';
        state.settings.customBgUrl = dataUrl;
        bgSelect.value = 'custom';
        applyBackground('custom', dataUrl);
        saveState();
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  }

  // ─── Names & Checklist ───────────────────────────────────────────────────────
  function rebuildChecklist() {
    namesChecklist.innerHTML = '';
    if (state.names.length === 0) {
      namesChecklist.innerHTML = '<div style="font-size:0.75rem;opacity:0.5;padding:4px 0;">Noch keine Namen eingegeben</div>';
      return;
    }
    state.names.forEach((name, i) => {
      if (!name.trim()) return;
      const isActive = state.activeNames.includes(name);
      const item = document.createElement('div');
      item.className = 'checklist-item';

      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.id = `nc-${i}`;
      cb.checked = isActive;
      cb.addEventListener('change', () => {
        if (cb.checked) { if (!state.activeNames.includes(name)) state.activeNames.push(name); }
        else { state.activeNames = state.activeNames.filter(n => n !== name); }
        updateActiveCount(); updateWheel(); saveState();
      });

      const lbl = document.createElement('label');
      lbl.htmlFor = `nc-${i}`;
      lbl.textContent = name;

      const del = document.createElement('button');
      del.className = 'del-name-btn';
      del.innerHTML = '&times;';
      del.title = 'Entfernen';
      del.addEventListener('click', () => {
        state.names.splice(i, 1);
        state.activeNames = state.activeNames.filter(n => n !== name);
        namesTextarea.value = state.names.join('\n');
        rebuildChecklist(); updateActiveCount(); updateWheel(); saveState();
      });

      item.appendChild(cb); item.appendChild(lbl); item.appendChild(del);
      namesChecklist.appendChild(item);
    });
  }

  function updateActiveCount() {
    activeCount.textContent = state.activeNames.length + ' aktiv';
  }

  function updateWheel() { Wheel.setNames(state.activeNames); }

  function parseNamesFromTextarea() {
    const lines = namesTextarea.value.split('\n').map(l => l.trim()).filter(l => l.length > 0);
    const prevActive = new Set(state.activeNames);
    state.names = lines;
    // Keep existing active status; new names are active by default
    state.activeNames = lines.filter(n => prevActive.has(n));
    lines.forEach(n => { if (!state.activeNames.includes(n)) state.activeNames.push(n); });
    rebuildChecklist(); updateActiveCount(); updateWheel(); saveState();
  }

  // ─── Spin Events ────────────────────────────────────────────────────────────
  function onSpinStart() {
    body.classList.add('spinning');
    // Collapse BOTH panels so the wheel goes fullscreen. The toggle arrows are
    // hidden during the spin (CSS) and the panels stay closed afterwards — the
    // user reopens them manually via the arrows.
    closeAllDrawers();
    scheduleWheelResize();   // grow the wheel into the freed space (docked mode)

    // Background music = streamed MP3 (audible even with the iOS mute switch)
    startSelectedMusic();

    if (state.settings.rattleEnabled) {
      SoundSystem.startRattle(state.settings.rattleType, 1);
    }
  }

  function onSpinEnd(winner) {
    body.classList.remove('spinning');
    // Panels stay collapsed → wheel remains fullscreen. syncPanels() just makes
    // the arrows reappear so the user can reopen the panels when they want.
    syncPanels();

    SoundSystem.stopRattle();

    // Music: only fade out if the user opted in ("Ausblenden bei Ergebnis").
    // Otherwise it keeps looping endlessly and continues through further spins.
    if (isMusicActive && state.settings.fadeOnResult) {
      isMusicActive = false;
      playingMusicId = null;
      SoundSystem.fadeOutCustomMusic(1.5);
    }

    // Winner sound (toggleable): decoded MP3 via Web Audio, fanfare fallback.
    // Fires here at the result only — never at spin start.
    if (state.settings.winnerSoundEnabled) {
      SoundSystem.playWinner(Math.min(1, state.settings.musicVolume + 0.25));
    }
    showWinnerModal(winner);

    if (state.settings.removeWinner) removeNameFromActive(winner.name);
  }

  // ─── Winner Modal ────────────────────────────────────────────────────────────
  function showWinnerModal(winner) {
    winnerNameEl.textContent = winner.name;
    winnerModal.classList.remove('hidden');
    requestAnimationFrame(() => winnerModal.classList.add('show'));
    body.classList.add('result-shown');
    spawnConfetti();
    removeBtn.disabled = state.activeNames.length <= 1;
    winnerModal.dataset.winnerName = winner.name;
  }

  function hideWinnerModal() {
    winnerModal.classList.remove('show');
    body.classList.remove('result-shown');
    setTimeout(() => winnerModal.classList.add('hidden'), 380);
    clearConfetti();
  }

  function removeNameFromActive(name) {
    state.activeNames = state.activeNames.filter(n => n !== name);
    namesChecklist.querySelectorAll('input[type=checkbox]').forEach(cb => {
      if (cb.nextElementSibling && cb.nextElementSibling.textContent === name) cb.checked = false;
    });
    updateActiveCount(); updateWheel(); saveState();
  }

  // ─── Confetti ────────────────────────────────────────────────────────────────
  function spawnConfetti() {
    const c = $('confetti-container');
    c.innerHTML = '';
    const colors = ['#FF6B6B','#FFD93D','#6BCB77','#4D96FF','#FF6FC8','#FFA500','#845EC2'];
    for (let i = 0; i < 90; i++) {
      const p = document.createElement('div');
      p.className = 'confetti-piece';
      p.style.cssText = `left:${Math.random()*100}%;animation-delay:${Math.random()*1.5}s;
        animation-duration:${1.4+Math.random()*2}s;background:${colors[Math.floor(Math.random()*colors.length)]};
        width:${5+Math.random()*8}px;height:${5+Math.random()*8}px;
        transform:rotate(${Math.random()*360}deg);border-radius:${Math.random()>.5?'50%':'0'};`;
      c.appendChild(p);
    }
  }

  function clearConfetti() {
    const c = $('confetti-container');
    if (c) c.innerHTML = '';
  }

  // ─── Save ────────────────────────────────────────────────────────────────────
  function saveState() { Presets.save(state); }

  // ─── Bind Events ─────────────────────────────────────────────────────────────
  function bindEvents() {
    // Sidebar toggles (edge tabs)
    toggleNamesBtn.addEventListener('click', () => togglePanel('names'));
    toggleSettingsBtn.addEventListener('click', () => togglePanel('settings'));

    // Drawer backdrop + in-drawer × buttons (overlay mode)
    if (drawerBackdrop) drawerBackdrop.addEventListener('click', closeAllDrawers);
    document.querySelectorAll('.drawer-close').forEach((btn) => {
      btn.addEventListener('click', () => closePanel(btn.dataset.close));
    });

    // Re-flow panels when crossing the docked/overlay breakpoint (rotate/resize)
    if (mqDrawer.addEventListener) mqDrawer.addEventListener('change', onBreakpointChange);
    else if (mqDrawer.addListener) mqDrawer.addListener(onBreakpointChange);  // older Safari

    // Names
    namesTextarea.addEventListener('input', debounce(parseNamesFromTextarea, 500));

    loadTxtBtn.addEventListener('click', () => loadTxtInput.click());
    loadTxtInput.addEventListener('change', async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      try {
        const lines = await Presets.loadTxtFile(file);
        state.names = lines; state.activeNames = [...lines];
        namesTextarea.value = lines.join('\n');
        rebuildChecklist(); updateActiveCount(); updateWheel(); saveState();
      } catch (err) { alert('Fehler: ' + err.message); }
      loadTxtInput.value = '';
    });

    removeWinnerToggle.addEventListener('change', () => {
      state.settings.removeWinner = removeWinnerToggle.checked; saveState();
    });

    // Select all / deselect all
    selectAllBtn.addEventListener('click', () => {
      const allActive = state.names.every(n => state.activeNames.includes(n));
      if (allActive) {
        // Deselect all (keep at least 1 if only 1 exists)
        state.activeNames = state.names.length === 1 ? [...state.names] : [];
      } else {
        state.activeNames = [...state.names];
      }
      rebuildChecklist(); updateActiveCount(); updateWheel(); saveState();
      selectAllBtn.textContent = state.activeNames.length === state.names.length ? 'Keine' : 'Alle';
    });

    // Spin duration
    spinDurationSlider.addEventListener('input', () => {
      const val = parseInt(spinDurationSlider.value);
      spinDurationVal.textContent = val + 's';
      state.settings.spinDuration = val;
      Wheel.setSpinDuration(val * 1000); saveState();
    });

    // Music
    musicSelect.addEventListener('change', () => {
      state.settings.music = musicSelect.value;
      uploadMusicBtn.style.display = musicSelect.value === 'upload' ? 'inline-flex' : 'none';
      updateMusicCredit(musicSelect.value);
      preloadSelectedMusic(musicSelect.value);
      // If music is already running (endless mode), reflect the change live
      if (SoundSystem.isMusicPlaying()) {
        if (musicSelect.value === 'none') {
          SoundSystem.stopCustomMusic(); playingMusicId = null; isMusicActive = false;
        } else if (TRACKS[musicSelect.value]) {
          SoundSystem.playStreamMusic(TRACKS[musicSelect.value].url, state.settings.musicVolume);
          playingMusicId = musicSelect.value; isMusicActive = true;
        }
        // 'random' / 'upload' take effect on the next spin
      }
      saveState();
    });
    musicVolumeSlider.addEventListener('input', () => {
      const vol = parseInt(musicVolumeSlider.value) / 100;
      musicVolumeVal.textContent = Math.round(vol * 100) + '%';
      state.settings.musicVolume = vol;
      SoundSystem.setCustomMusicVolume(vol); saveState();
    });
    fadeOnResultToggle.addEventListener('change', () => {
      state.settings.fadeOnResult = fadeOnResultToggle.checked; saveState();
    });
    winnerSoundToggle.addEventListener('change', () => {
      state.settings.winnerSoundEnabled = winnerSoundToggle.checked; saveState();
    });
    uploadMusicBtn.addEventListener('click', () => uploadMusicInput.click());
    uploadMusicInput.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (file) { customMusicFile = file; uploadMusicBtn.textContent = '✓ ' + file.name.substring(0, 18); }
      uploadMusicInput.value = '';
    });

    // Rattle
    rattleToggle.addEventListener('change', () => {
      state.settings.rattleEnabled = rattleToggle.checked; saveState();
    });
    rattleTypeSelect.addEventListener('change', () => {
      state.settings.rattleType = rattleTypeSelect.value; saveState();
    });

    // Theme
    themeSelect.addEventListener('change', () => {
      state.settings.theme = themeSelect.value;
      applyTheme(themeSelect.value); saveState();
    });

    // Background
    bgSelect.addEventListener('change', () => {
      state.settings.background = bgSelect.value;
      if (bgSelect.value !== 'custom') { state.settings.customBgUrl = null; customBgObjectUrl = null; }
      applyBackground(bgSelect.value, state.settings.customBgUrl); saveState();
    });
    uploadBgBtn.addEventListener('click', () => uploadBgInput.click());
    uploadBgInput.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (file) setBackgroundFromFile(file);
      uploadBgInput.value = '';
    });

    // Presets
    savePresetBtn.addEventListener('click', () => {
      presetModal.classList.remove('hidden');
      requestAnimationFrame(() => presetModal.classList.add('show'));
    });
    presetCancelBtn.addEventListener('click', () => {
      presetModal.classList.remove('show');
      setTimeout(() => presetModal.classList.add('hidden'), 280);
    });
    presetConfirmBtn.addEventListener('click', () => {
      const name = presetNameInput.value.trim() || 'Mein Preset';
      const includes = [];
      if (presetIncludeNames.checked) includes.push('names');
      if (presetIncludeSettings.checked) includes.push('settings');
      Presets.exportPreset(state, name, includes);
      presetModal.classList.remove('show');
      setTimeout(() => presetModal.classList.add('hidden'), 280);
    });
    loadPresetBtn.addEventListener('click', () => loadPresetInput.click());
    loadPresetInput.addEventListener('change', async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      try {
        const preset = await Presets.importPreset(file);
        if (preset.includes && preset.includes.includes('names') && preset.names) {
          state.names = preset.names; state.activeNames = preset.activeNames || preset.names;
          namesTextarea.value = state.names.join('\n');
        }
        if (preset.includes && preset.includes.includes('settings') && preset.settings) {
          state.settings = Object.assign({}, state.settings, preset.settings);
        }
        applyState(); saveState();
        alert(`Preset "${preset.name}" geladen!`);
      } catch (err) { alert('Fehler: ' + err.message); }
      loadPresetInput.value = '';
    });
    exportPresetBtn.addEventListener('click', () => {
      Presets.exportPreset(state, 'export', ['names', 'settings']);
    });

    // Winner modal
    keepBtn.addEventListener('click', hideWinnerModal);
    removeBtn.addEventListener('click', () => {
      const name = winnerModal.dataset.winnerName;
      if (name) removeNameFromActive(name);
      hideWinnerModal();
    });
    closeModalBtn.addEventListener('click', hideWinnerModal);
    winnerModal.addEventListener('click', (e) => { if (e.target === winnerModal) hideWinnerModal(); });
    presetModal.addEventListener('click', (e) => {
      if (e.target === presetModal) {
        presetModal.classList.remove('show');
        setTimeout(() => presetModal.classList.add('hidden'), 280);
      }
    });

    // ─── Keyboard: Space = hold-to-spin, Escape = close modals ──
    let spaceHolding = false;
    document.addEventListener('keydown', (e) => {
      if (e.target.tagName === 'TEXTAREA' || e.target.tagName === 'INPUT') return;
      if (e.code === 'Space') {
        e.preventDefault();
        // Blur select/button so panels don't intercept further keypresses
        const tag = e.target.tagName;
        if (tag === 'SELECT' || tag === 'BUTTON') e.target.blur();
        if (!e.repeat && !spaceHolding) {
          spaceHolding = true;
          Wheel.startHold();
        } else if (e.repeat && Wheel.isSpinning()) {
          Wheel.addBoost();
        }
      }
      if (e.code === 'Escape') {
        if (!winnerModal.classList.contains('hidden')) hideWinnerModal();
        if (!presetModal.classList.contains('hidden')) {
          presetModal.classList.remove('show');
          setTimeout(() => presetModal.classList.add('hidden'), 280);
        }
      }
    });
    document.addEventListener('keyup', (e) => {
      if (e.code === 'Space') {
        e.preventDefault();
        spaceHolding = false;
        Wheel.endHold();
      }
    });
  }

  function debounce(fn, delay) {
    let t;
    return function (...args) { clearTimeout(t); t = setTimeout(() => fn.apply(this, args), delay); };
  }

  document.addEventListener('DOMContentLoaded', init);
})();
