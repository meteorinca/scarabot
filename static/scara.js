
(function(){
  const params = window.__PARAMS__ || {};
  const canvas = document.getElementById('scene');
  const ctx = canvas.getContext('2d');

  // UI elements
  const playBtn = document.getElementById('play');
  const pauseBtn = document.getElementById('pause');
  const resetBtn = document.getElementById('reset');
  const speedEl = document.getElementById('speed');
  const L1El = document.getElementById('L1');
  const L2El = document.getElementById('L2');
  const t1El = document.getElementById('theta1');
  const t2El = document.getElementById('theta2');
  const t1minEl = document.getElementById('t1min');
  const t1maxEl = document.getElementById('t1max');
  const t2minEl = document.getElementById('t2min');
  const t2maxEl = document.getElementById('t2max');
  const cloudEl = document.getElementById('cloud');
  const ringsEl = document.getElementById('rings');
  const poseLabel = document.getElementById('pose-label');
  const zread = document.getElementById('zread');

  // State
  const state = {
    L1: params.L1 ?? 0.35,
    L2: params.L2 ?? 0.25,
    theta1: params.theta1 ?? 20,
    theta2: params.theta2 ?? 40,
    t1min: params.t1_min ?? -150,
    t1max: params.t1_max ?? 150,
    t2min: params.t2_min ?? -150,
    t2max: params.t2_max ?? 150,
    speed: params.speed_deg_s ?? 40,   // deg per second for auto motion
    z: params.z ?? 0.12,
    running: true,
    cloud: true,
    rings: true,
    cloudPts: null,
    timePrev: performance.now()
  };

  // Init UI defaults
  speedEl.value = state.speed;
  L1El.value = state.L1;
  L2El.value = state.L2;
  t1El.value = state.theta1;
  t2El.value = state.theta2;
  t1minEl.value = state.t1min;
  t1maxEl.value = state.t1max;
  t2minEl.value = state.t2min;
  t2maxEl.value = state.t2max;
  cloudEl.checked = true;
  ringsEl.checked = true;
  zread.textContent = state.z.toFixed(3);

  // Events
  playBtn.onclick = () => state.running = true;
  pauseBtn.onclick = () => state.running = false;
  resetBtn.onclick = () => { state.theta1 = 0; state.theta2 = 0; };
  speedEl.oninput = () => state.speed = +speedEl.value;
  L1El.onchange = () => { state.L1 = Math.max(0.01, +L1El.value); state.cloudPts = null; };
  L2El.onchange = () => { state.L2 = Math.max(0.01, +L2El.value); state.cloudPts = null; };
  t1El.oninput = () => state.theta1 = +t1El.value;
  t2El.oninput = () => state.theta2 = +t2El.value;
  t1minEl.onchange = () => { state.t1min = +t1minEl.value; state.cloudPts = null; };
  t1maxEl.onchange = () => { state.t1max = +t1maxEl.value; state.cloudPts = null; };
  t2minEl.onchange = () => { state.t2min = +t2minEl.value; state.cloudPts = null; };
  t2maxEl.onchange = () => { state.t2max = +t2maxEl.value; state.cloudPts = null; };
  cloudEl.onchange = () => state.cloud = cloudEl.checked;
  ringsEl.onchange = () => state.rings = ringsEl.checked;

  // Math helpers
  const DEG2RAD = Math.PI / 180;
  function fk(theta1, theta2, L1, L2) {
    const c1 = Math.cos(theta1), s1 = Math.sin(theta1);
    const c12 = Math.cos(theta1 + theta2), s12 = Math.sin(theta1 + theta2);
    const p0 = [0, 0];
    const p1 = [L1 * c1, L1 * s1];
    const p2 = [p1[0] + L2 * c12, p1[1] + L2 * s12];
    return { p0, p1, p2 };
  }

  // Workspace sampling
  function sampleCloud(n=2500) {
    const pts = new Float32Array(n * 2);
    for (let i=0;i<n;i++) {
      const t1 = (state.t1min + Math.random()*(state.t1max - state.t1min)) * DEG2RAD;
      const t2 = (state.t2min + Math.random()*(state.t2max - state.t2min)) * DEG2RAD;
      const { p2 } = fk(t1, t2, state.L1, state.L2);
      pts[2*i+0] = p2[0];
      pts[2*i+1] = p2[1];
    }
    return pts;
  }

  // View transform: world meters to canvas px
  function makeView() {
    const margin = 30;
    const reach = (state.L1 + state.L2) * 1.1;
    const worldMin = [-reach, -reach];
    const worldMax = [ reach,  reach];
    const w = canvas.width, h = canvas.height;
    const sx = (w - 2*margin) / (worldMax[0]-worldMin[0]);
    const sy = (h - 2*margin) / (worldMax[1]-worldMin[1]);
    const s = Math.min(sx, sy);
    const ox = margin + (w - 2*margin)/2;
    const oy = margin + (h - 2*margin)/2;
    return { s, ox, oy };
  }
  function toPx(pt, view) {
    return [ view.ox + pt[0]*view.s, view.oy - pt[1]*view.s ];
  }

  // Drawing
  function drawRings(view) {
    const r0 = 0.04 * (state.L1 + state.L2);
    const radii = [r0, r0*1.6, r0*2.2];
    ctx.save();
    ctx.strokeStyle = "#ffaa00";
    radii.forEach((r, i)=>{
      ctx.beginPath();
      const R = r * view.s;
      ctx.arc(view.ox, view.oy, R, 0, Math.PI*2);
      ctx.globalAlpha = 0.6 - i*0.15;
      ctx.stroke();
    });
    ctx.restore();
  }

  function drawCloud(view) {
    if (!state.cloud) return;
    if (!state.cloudPts) state.cloudPts = sampleCloud(3500);
    ctx.save();
    ctx.globalAlpha = 0.12;
    ctx.fillStyle = "#ffd27f";
    for (let i=0;i<state.cloudPts.length;i+=2){
      const x = view.ox + state.cloudPts[i] * view.s;
      const y = view.oy - state.cloudPts[i+1] * view.s;
      ctx.fillRect(x, y, 1.2, 1.2);
    }
    ctx.restore();
  }

  function draw() {
    const view = makeView();
    ctx.clearRect(0,0,canvas.width, canvas.height);

    // grid
    ctx.save();
    ctx.strokeStyle = "#1b2233";
    ctx.lineWidth = 1;
    const step = 0.05 * (state.L1 + state.L2);
    for (let x=-1; x<=1; x+=step) {
      const p1 = toPx([x, -1], view);
      const p2 = toPx([x,  1], view);
      ctx.beginPath(); ctx.moveTo(p1[0], p1[1]); ctx.lineTo(p2[0], p2[1]); ctx.stroke();
    }
    for (let y=-1; y<=1; y+=step) {
      const p1 = toPx([-1, y], view);
      const p2 = toPx([ 1, y], view);
      ctx.beginPath(); ctx.moveTo(p1[0], p1[1]); ctx.lineTo(p2[0], p2[1]); ctx.stroke();
    }
    ctx.restore();

    // workspace
    drawCloud(view);

    // kinematics
    const th1 = state.theta1 * DEG2RAD;
    const th2 = state.theta2 * DEG2RAD;
    const { p0, p1, p2 } = fk(th1, th2, state.L1, state.L2);

    // coaxial rings
    if (state.rings) drawRings(view);

    // links
    const P0 = toPx(p0, view);
    const P1 = toPx(p1, view);
    const P2 = toPx(p2, view);

    ctx.lineWidth = 8;
    ctx.strokeStyle = "#60a5fa";
    ctx.beginPath(); ctx.moveTo(P0[0], P0[1]); ctx.lineTo(P1[0], P1[1]); ctx.stroke();
    ctx.strokeStyle = "#34d399";
    ctx.beginPath(); ctx.moveTo(P1[0], P1[1]); ctx.lineTo(P2[0], P2[1]); ctx.stroke();

    // joints
    ctx.fillStyle = "#e5e7eb";
    ctx.beginPath(); ctx.arc(P0[0], P0[1], 6, 0, Math.PI*2); ctx.fill();
    ctx.beginPath(); ctx.arc(P1[0], P1[1], 6, 0, Math.PI*2); ctx.fill();
    ctx.fillRect(P2[0]-5, P2[1]-5, 10, 10); // end-effector

    // HUD label
    poseLabel.textContent =
      `θ1=${state.theta1.toFixed(1)}°, θ2=${state.theta2.toFixed(1)}°, ` +
      `x=${p2[0].toFixed(3)} m, y=${p2[1].toFixed(3)} m, z=${state.z.toFixed(3)} m`;
  }

  // Animation
  function step(ts) {
    const dt = Math.min(0.05, (ts - state.timePrev) / 1000);
    state.timePrev = ts;

    if (state.running) {
      const s = state.speed * dt;
      // simple auto motion: sweep within bounds using sin/cos with different frequencies
      const t = ts / 1000;
      const t1span = (state.t1max - state.t1min) * 0.5;
      const t2span = (state.t2max - state.t2min) * 0.5;
      const t1mid = (state.t1max + state.t1min) * 0.5;
      const t2mid = (state.t2max + state.t2min) * 0.5;
      state.theta1 = t1mid + t1span * Math.sin(0.6 * t);
      state.theta2 = t2mid + t2span * Math.cos(0.9 * t);
      t1El.value = state.theta1;
      t2El.value = state.theta2;
    }
    draw();
    requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
})();
