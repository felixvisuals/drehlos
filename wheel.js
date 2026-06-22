/**
 * wheel.js - Canvas-based spinning wheel
 * Fixes: correct winner at 12 o'clock, rattle sync, hold-to-spin, boost
 */

const Wheel = (() => {
  let canvas, ctx;
  let names = [];
  let currentAngle = 0;
  let isSpinning = false;
  let animFrame = null;
  let spinStartTime = null;
  let spinDuration = 8000;
  let startAngle = 0;
  let totalRotation = 0;
  let onSpinEnd = null;
  let onSpinStart = null;
  let highlightIndex = -1;
  let lastTickIndex = -1;

  // Hold-to-spin state
  let holdStartTime = null;
  let isHolding = false;
  let chargeLevel = 0;

  // Theme-aware color palettes
  const PALETTES = {
    'neo-brutalism': ['#FF6B6B','#FFD93D','#6BCB77','#4D96FF','#FF6FC8','#FFA500','#845EC2','#00C9A7','#FF9671','#F9F871'],
    'terminal':      ['#0d2d0d','#1a3a1a','#0f280f','#162e16','#1e401e','#133013','#1b3b1b','#0b220b','#172f17','#1f4f1f'],
    'futuristic':    ['#0d2137','#0a1e33','#0c1f3a','#091b30','#0b2040','#071830','#0e2340','#0a1d38','#081c35','#0c2238'],
    'minimal':       ['#f0f0f0','#e8e8e8','#f5f5f5','#ebebeb','#e4e4e4','#f8f8f8','#e0e0e0','#eeeeee','#e6e6e6','#f2f2f2'],
    'colorful':      ['#FF6B9D','#FFC75F','#845EC2','#00C9A7','#FF9671','#4D96FF','#6BCB77','#FF6B6B','#FFD93D','#00B4D8'],
    'cyberpunk':     ['#2d0050','#3a005a','#1a0038','#2a0045','#200040','#310053','#250042','#1c003c','#280048','#23003e'],
    'retro':         ['#C0C0C0','#d4d0c8','#E8E8E8','#b8b8b8','#dcdcdc','#c8c8c8','#d0d0d0','#b0b0b0','#a8a8a8','#c4c4c4'],
    'wooden':        ['#8B4513','#A0522D','#CD853F','#D2691E','#B8680A','#C4822E','#9C5718','#B86B22','#AA6010','#BE7530'],
    'mario':         ['#E52521','#FBD000','#43A1FF','#00A950','#F89C26','#E52521','#FBD000','#43A1FF','#FFFFFF','#00A950'],
    'spring':        ['#FF6EB4','#A8E063','#FFD166','#7ECEF4','#F28482','#84A98C','#FFB347','#C3B1E1','#FDFFB6','#E9C46A'],
    'rainforest':    ['#2d5a27','#3a7d44','#588157','#1b4332','#40916c','#52b788','#74c69d','#2d6a4f','#1a3c2a','#356843'],
    'ocean':         ['#023e8a','#0077b6','#0096c7','#00b4d8','#48cae4','#03045e','#0077b6','#0096c7','#023e8a','#00509e'],
    'minecraft':     ['#5d7c15','#8b8b8b','#8B6914','#7a7a7a','#3b5323','#6b6b6b','#4a3728','#5d7c15','#8b8b8b','#3b5323'],
    'football':      ['#2e7d32','#1b5e20','#388e3c','#27632a','#43a047','#1e6823','#33691e','#2e7d32','#1b5e20','#388e3c'],
  };

  function getTheme() { return document.body.getAttribute('data-theme') || 'neo-brutalism'; }
  function getPalette() { return PALETTES[getTheme()] || PALETTES['neo-brutalism']; }

  function getTextColor(theme) {
    const darkThemes = ['terminal','futuristic','cyberpunk','ocean','rainforest','minecraft','football'];
    if (darkThemes.includes(theme)) return '#ffffff';
    if (theme === 'retro') return '#000000';
    if (theme === 'wooden') return '#fff8f0';
    if (theme === 'mario') return '#ffffff';
    return '#000000';
  }

  function getSegmentBorderColor(theme) {
    const map = {
      'neo-brutalism':'#000000','terminal':'#33ff00','futuristic':'#00d4ff',
      'minimal':'#cccccc','colorful':'#ffffff','cyberpunk':'#ff00ff',
      'retro':'#808080','wooden':'#4a2000','mario':'#000000',
      'spring':'#ffffff','rainforest':'#1a3c2a','ocean':'#001a4d','minecraft':'#000000',
      'football':'#ffffff',
    };
    return map[theme] || '#000000';
  }

  function init(canvasEl) {
    canvas = canvasEl;
    ctx = canvasEl.getContext('2d');
    // Hide HTML pointer – drawn on canvas instead (no gradient cutoff)
    const htmlPointer = document.getElementById('pointer');
    if (htmlPointer) htmlPointer.style.display = 'none';
    resize();
    window.addEventListener('resize', resize);

    canvas.addEventListener('mousedown', handlePointerDown);
    canvas.addEventListener('mouseup', handlePointerUp);
    canvas.addEventListener('mouseleave', handlePointerLeave);
    canvas.addEventListener('touchstart', handlePointerDown, { passive: false });
    canvas.addEventListener('touchend', handlePointerUp, { passive: false });
    canvas.style.cursor = 'pointer';
    // Make canvas focusable so Space key works immediately on page load
    canvas.tabIndex = 0;
    canvas.style.outline = 'none';
    setTimeout(() => canvas.focus(), 150);
  }

  function dpr() { return Math.max(1, Math.min(window.devicePixelRatio || 1, 3)); }

  function resize() {
    if (!canvas) return;
    const container = canvas.parentElement;
    const cssSize = Math.min(container.clientWidth, container.clientHeight) * 0.92;
    const r = dpr();
    // Render the backing store at device resolution so the wheel is as crisp as
    // the DOM/text on Retina & iPad displays, then display it at the CSS size.
    canvas.width = Math.round(cssSize * r);
    canvas.height = Math.round(cssSize * r);
    canvas.style.width = cssSize + 'px';
    canvas.style.height = cssSize + 'px';
    draw();
  }

  function setNames(nameArray) {
    names = nameArray.filter(n => n.trim() !== '');
    highlightIndex = -1;
    draw();
  }

  function setSpinDuration(ms) { spinDuration = ms; }

  // ─── Hold / Pointer Handling ───────────────────────────────────────────────
  function handlePointerDown(e) {
    e.preventDefault();
    if (names.length < 1) return;

    if (isSpinning) {
      addBoost();
      return;
    }
    holdStartTime = performance.now();
    isHolding = true;
    canvas.style.cursor = 'grabbing';
    requestAnimationFrame(updateCharge);
  }

  function handlePointerUp(e) {
    e.preventDefault();
    if (!isHolding) return;
    isHolding = false;
    canvas.style.cursor = 'pointer';
    if (!isSpinning) {
      const holdMs = Math.min(performance.now() - holdStartTime, 2500);
      chargeLevel = 0;
      draw();
      spin(holdMs);
    }
    holdStartTime = null;
  }

  function handlePointerLeave() {
    if (isHolding && !isSpinning) {
      isHolding = false;
      chargeLevel = 0;
      draw();
    }
  }

  function updateCharge() {
    if (!isHolding || isSpinning) return;
    const elapsed = performance.now() - holdStartTime;
    chargeLevel = Math.min(elapsed / 2000, 1);
    draw();
    requestAnimationFrame(updateCharge);
  }

  // External hold trigger (keyboard)
  function startHold() {
    if (isSpinning) { addBoost(); return; }
    if (!isHolding && names.length >= 1) {
      holdStartTime = performance.now();
      isHolding = true;
      requestAnimationFrame(updateCharge);
    }
  }

  function endHold() {
    if (!isHolding) return;
    isHolding = false;
    canvas.style.cursor = 'pointer';
    if (!isSpinning) {
      const holdMs = Math.min(performance.now() - holdStartTime, 2500);
      chargeLevel = 0;
      draw();
      spin(holdMs);
    }
    holdStartTime = null;
  }

  // ─── Boost mid-spin ────────────────────────────────────────────────────────
  function addBoost() {
    if (!isSpinning) return;
    const elapsed = performance.now() - spinStartTime;
    const progress = Math.min(elapsed / spinDuration, 0.98);
    const easedProgress = easeOut(progress);

    const currentPos = startAngle + totalRotation * easedProgress;
    const remaining = totalRotation * (1 - easedProgress);

    startAngle = currentPos;
    totalRotation = remaining + Math.PI * (4 + Math.random() * 2);
    spinStartTime = performance.now();
    spinDuration = Math.max((spinDuration - elapsed) * 0.5 + 2500, 2500);
  }

  // ─── Spin ──────────────────────────────────────────────────────────────────
  function spin(holdMs) {
    holdMs = holdMs === undefined ? 300 : holdMs;
    if (isSpinning || names.length < 1) return;
    if (window.SoundSystem) SoundSystem.resume();
    isSpinning = true;
    lastTickIndex = -1;
    highlightIndex = -1;
    spinStartTime = performance.now();
    startAngle = currentAngle;

    const multiplier = Math.max(1, Math.min(1 + (holdMs - 150) / 700, 3.5));
    const minRotations = (4 + Math.random() * 4) * multiplier;
    totalRotation = minRotations * Math.PI * 2 + Math.random() * Math.PI * 2;

    if (onSpinStart) onSpinStart();
    animate();
  }

  function easeOut(t) { return 1 - Math.pow(1 - t, 3); }

  function animate() {
    const now = performance.now();
    const elapsed = now - spinStartTime;
    const progress = Math.min(elapsed / spinDuration, 1);
    const easedProgress = easeOut(progress);

    currentAngle = startAngle + totalRotation * easedProgress;

    // ── Rattle tick: fires when a new segment crosses 12 o'clock ──
    const segCount = names.length;
    if (segCount > 0) {
      const segAngle = (Math.PI * 2) / segCount;
      // Same formula as getWinner: segment index at the top pointer
      const tickIndex = (((Math.floor(-currentAngle / segAngle) % segCount) + segCount) % segCount);
      if (tickIndex !== lastTickIndex) {
        lastTickIndex = tickIndex;
        const speed = 1 - easedProgress;
        if (window._onWheelTick) window._onWheelTick(speed);
      }
    }

    draw();

    if (progress < 1) {
      animFrame = requestAnimationFrame(animate);
    } else {
      currentAngle = startAngle + totalRotation;
      isSpinning = false;
      const winner = getWinner();
      highlightIndex = winner.index;
      draw();
      if (onSpinEnd) onSpinEnd(winner);
    }
  }

  // ─── Winner: segment at 12 o'clock (top) ──────────────────────────────────
  // Segments drawn starting at currentAngle - PI/2 (so segment 0 begins at top when angle=0).
  // At 12 o'clock, canvas angle = -PI/2.
  // Segment i starts at: currentAngle - PI/2 + i*segAngle
  // Condition: startA <= -PI/2 < startA + segAngle
  // => i = floor(-currentAngle / segAngle) mod n
  function getWinner() {
    if (names.length === 0) return { name: '', index: -1 };
    const n = names.length;
    const segAngle = (Math.PI * 2) / n;
    const index = (((Math.floor(-currentAngle / segAngle) % n) + n) % n);
    return { name: names[index], index };
  }

  // ─── Drawing ───────────────────────────────────────────────────────────────
  function draw() {
    if (!canvas || !ctx) return;
    const r = dpr();
    ctx.setTransform(r, 0, 0, r, 0, 0);   // draw in CSS px, render at device resolution
    const w = canvas.width / r, h = canvas.height / r;
    const cx = w / 2, cy = h / 2;
    // Extra margin so the pointer (above the ring) and the gold winner glow are
    // never clipped by the canvas edge.
    const radius = Math.min(w, h) / 2 - 30;

    ctx.clearRect(0, 0, w, h);
    if (names.length === 0) {
      drawEmptyWheel(cx, cy, radius);
      return;
    }

    const segCount = names.length;
    const segAngle = (Math.PI * 2) / segCount;
    const theme = getTheme();
    const palette = getPalette();
    const borderColor = getSegmentBorderColor(theme);
    const textColor = getTextColor(theme);

    for (let i = 0; i < segCount; i++) {
      const startA = currentAngle + i * segAngle - Math.PI / 2;
      const endA = startA + segAngle;
      const color = palette[i % palette.length];
      const isHighlighted = i === highlightIndex;

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, radius, startA, endA);
      ctx.closePath();
      if (isHighlighted) { ctx.shadowColor = '#FFD700'; ctx.shadowBlur = 22; }
      ctx.fillStyle = isHighlighted ? lightenColor(color, 35) : color;
      ctx.fill();
      ctx.strokeStyle = borderColor;
      ctx.lineWidth = isHighlighted ? 3 : 1.5;
      ctx.stroke();
      ctx.restore();

      // ─ Name text ─
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(startA + segAngle / 2);
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';

      const maxWidth = radius * 0.52;
      // Larger base font size for readability
      let fontSize = Math.min(
        Math.abs(radius * Math.sin(segAngle / 2)) * 2.0,
        22,
        maxWidth / Math.max(names[i].length * 0.50, 1)
      );
      fontSize = Math.max(fontSize, 10);

      const fontFamily = getComputedStyle(document.body).getPropertyValue('--font-body').trim() || 'Space Grotesk, sans-serif';
      ctx.font = `bold ${fontSize}px ${fontFamily}`;
      ctx.fillStyle = isHighlighted ? '#FFD700' : textColor;

      if (theme === 'terminal') { ctx.shadowColor = '#33ff00'; ctx.shadowBlur = 6; }
      if (theme === 'futuristic') { ctx.shadowColor = '#00d4ff'; ctx.shadowBlur = 8; }
      if (theme === 'cyberpunk') { ctx.shadowColor = '#ff00ff'; ctx.shadowBlur = 8; }
      if (theme === 'ocean') { ctx.shadowColor = '#00e5ff'; ctx.shadowBlur = 6; }

      // Mario: white text with black outline for readability
      if (theme === 'mario') {
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = Math.max(fontSize * 0.15, 2);
        ctx.strokeText(truncateText(ctx, names[i], maxWidth), radius * 0.62, 0);
        ctx.fillStyle = '#ffffff';
      }
      // Spring/Colorful: black outline for bright segments
      if (theme === 'spring' || theme === 'colorful') {
        ctx.strokeStyle = 'rgba(0,0,0,0.4)';
        ctx.lineWidth = 2;
        ctx.strokeText(truncateText(ctx, names[i], maxWidth), radius * 0.62, 0);
      }

      ctx.fillText(truncateText(ctx, names[i], maxWidth), radius * 0.62, 0);
      ctx.restore();
    }

    drawOuterRing(cx, cy, radius, theme, borderColor);

    if (isHolding && chargeLevel > 0 && !isSpinning) {
      drawChargeArc(cx, cy, radius, chargeLevel, theme);
    }

    drawHub(cx, cy, radius * 0.12, theme, borderColor);
    drawPointer(cx, cy, radius, theme);
  }

  function drawPointer(cx, cy, radius, theme) {
    const colors = {
      'terminal':'#33ff00','futuristic':'#00d4ff','cyberpunk':'#ff00ff',
      'ocean':'#00e5ff','rainforest':'#4caf50','mario':'#fbd000',
      'spring':'#e91e63','minecraft':'#5d7c15','football':'#fff176',
    };
    const color = colors[theme] || 'var(--accent, #FF6B6B)';
    const px = cx;
    const py = cy - radius - 6;   // tip sits just above outer ring

    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = 12;
    // draw solid downward triangle
    ctx.beginPath();
    ctx.moveTo(px, py + 28);       // tip pointing down
    ctx.lineTo(px - 12, py);
    ctx.lineTo(px + 12, py);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.55)';
    ctx.lineWidth = 1.5;
    ctx.shadowBlur = 0;
    ctx.stroke();
    ctx.restore();
  }

  function drawChargeArc(cx, cy, radius, level, theme) {
    const colors = { terminal:'#33ff00', cyberpunk:'#ff00ff', futuristic:'#00d4ff', ocean:'#00e5ff' };
    const color = colors[theme] || '#FFD93D';
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, radius + 7, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * level);
    ctx.strokeStyle = color;
    ctx.lineWidth = 6;
    ctx.shadowColor = color;
    ctx.shadowBlur = 14;
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.restore();
  }

  function drawOuterRing(cx, cy, radius, theme, borderColor) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = ['neo-brutalism','mario'].includes(theme) ? 4 : 2;
    if (theme === 'terminal') { ctx.shadowColor = '#33ff00'; ctx.shadowBlur = 12; }
    if (theme === 'cyberpunk') { ctx.strokeStyle = '#ff00ff'; ctx.shadowColor = '#ff00ff'; ctx.shadowBlur = 15; }
    if (theme === 'ocean') { ctx.strokeStyle = '#00e5ff'; ctx.shadowColor = '#00e5ff'; ctx.shadowBlur = 15; }
    if (theme === 'rainforest') { ctx.shadowColor = '#52b788'; ctx.shadowBlur = 10; }
    ctx.stroke();
    ctx.restore();
  }

  function drawHub(cx, cy, r, theme, borderColor) {
    const hubColors = {
      'neo-brutalism':'#FFFDF5','terminal':'#0a0a0a','futuristic':'#0a0f1e',
      'minimal':'#ffffff','colorful':'#ffffff','cyberpunk':'#120458',
      'retro':'#C0C0C0','wooden':'#5c3a00','mario':'#E52521',
      'spring':'#ffffff','rainforest':'#1b2a1b','ocean':'#001e3c','minecraft':'#3c3c3c',
      'football':'#1b5e20'
    };
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = hubColors[theme] || '#ffffff';
    ctx.fill();
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.35, 0, Math.PI * 2);
    ctx.fillStyle = borderColor;
    ctx.fill();
    ctx.restore();
  }

  function drawEmptyWheel(cx, cy, radius) {
    const theme = getTheme();
    const borderColor = getSegmentBorderColor(theme);
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(128,128,128,0.1)';
    ctx.fill();
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = borderColor;
    ctx.font = 'bold 15px var(--font-body, sans-serif)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Namen hinzufügen ↑', cx, cy);
    ctx.restore();
    drawPointer(cx, cy, radius, theme);
  }

  function truncateText(ctx, text, maxWidth) {
    if (ctx.measureText(text).width <= maxWidth) return text;
    let t = text;
    while (t.length > 1 && ctx.measureText(t + '…').width > maxWidth) t = t.slice(0, -1);
    return t + '…';
  }

  function lightenColor(hex, amount) {
    const num = parseInt(hex.replace('#', ''), 16);
    const r = Math.min(255, (num >> 16) + amount);
    const g = Math.min(255, ((num >> 8) & 0xff) + amount);
    const b = Math.min(255, (num & 0xff) + amount);
    return `rgb(${r},${g},${b})`;
  }

  return {
    init, setNames, setSpinDuration,
    spin: (holdMs) => spin(holdMs),
    addBoost, startHold, endHold,
    redraw: draw,
    resize,
    isSpinning: () => isSpinning,
    onSpinEnd(fn) { onSpinEnd = fn; },
    onSpinStart(fn) { onSpinStart = fn; }
  };
})();
