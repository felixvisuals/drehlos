/**
 * presets.js - Default state + preset file export/import (.json) and .txt name lists.
 * No localStorage persistence: session state is in-memory only and resets on reload.
 */

const Presets = (() => {
  const LS_KEY = 'drehrad_state';
  const PRESET_VERSION = '1.0';

  function getDefault() {
    return {
      names: ['Alice', 'Bob', 'Charlie', 'Diana', 'Erik', 'Fiona'],
      activeNames: ['Alice', 'Bob', 'Charlie', 'Diana', 'Erik', 'Fiona'],
      settings: {
        spinDuration: 8,
        music: 'none',
        musicVolume: 0.6,
        fadeOnResult: false,   // default: music keeps looping endlessly across spins
        rattleEnabled: true,
        rattleType: 'wooden',
        winnerSoundEnabled: true,
        theme: 'neo-brutalism',
        background: 'dots',
        removeWinner: false,
        customBgUrl: null
      }
    };
  }

  // No cross-session persistence: names & settings live ONLY for the current
  // session. A reload starts fresh from the defaults. Lasting persistence is via
  // the Export / Load preset files (exportPreset / importPreset) instead.
  function load() {
    // Remove any state stored by older versions so nothing lingers on the device.
    try { localStorage.removeItem(LS_KEY); } catch (e) {}
    return getDefault();
  }

  function save() {
    // Intentionally a no-op — the session state is held in memory only.
  }

  function exportPreset(state, presetName, includes) {
    const preset = {
      version: PRESET_VERSION,
      name: presetName || 'Mein Preset',
      created: new Date().toISOString(),
      includes: includes || ['names', 'settings'],
      names: includes.includes('names') ? state.names : [],
      activeNames: includes.includes('names') ? state.activeNames : [],
      settings: includes.includes('settings') ? state.settings : {}
    };
    const blob = new Blob([JSON.stringify(preset, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(presetName || 'preset').replace(/\s+/g, '_')}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function importPreset(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const preset = JSON.parse(e.target.result);
          resolve(preset);
        } catch (err) {
          reject(new Error('Ungültige Preset-Datei'));
        }
      };
      reader.onerror = () => reject(new Error('Datei konnte nicht gelesen werden'));
      reader.readAsText(file);
    });
  }

  function loadTxtFile(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const lines = e.target.result
          .split('\n')
          .map(l => l.trim())
          .filter(l => l.length > 0);
        resolve(lines);
      };
      reader.onerror = () => reject(new Error('Datei konnte nicht gelesen werden'));
      reader.readAsText(file);
    });
  }

  return {
    load,
    save,
    exportPreset,
    importPreset,
    loadTxtFile,
    getDefault
  };
})();
