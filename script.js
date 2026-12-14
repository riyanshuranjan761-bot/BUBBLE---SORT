(() => {
  const $ = id => document.getElementById(id);
  const stage = $('stage'), status = $('status');
  const playBtn = $('play'), stepBtn = $('step'), shuffleBtn = $('shuffle');
  const speedEl = $('speed'), countEl = $('count');
  let custom = null;
  let arr = [], gen = null, playing = false, busy = false, finished = false;
  let cmp = 0, swp = 0, pass = 0, sp = 60;

  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const dur = () => 1100 - speedEl.value * 100;      // 1000ms .. 100ms

  // ambient bubbles
  const amb = $('ambient');
  for (let i = 0; i < 26; i++) {
    const s = 5 + Math.random() * 16, e = document.createElement('i');
    e.style.cssText = `left:${Math.random()*100}%;width:${s}px;height:${s}px;--dx:${(Math.random()*60-30)|0}px;` +
      `animation-duration:${9 + Math.random()*14}s;animation-delay:${-Math.random()*20}s`;
    amb.appendChild(e);
  }

  function layout() {
    const w = stage.clientWidth, h = stage.clientHeight;
    sp = w / arr.length;
    const vs = arr.map(b => b.v), max = Math.max(...vs), min = Math.min(...vs);
    arr.forEach((b, i) => {
      b.d = Math.min(h * 0.46, sp * 0.94) * (0.5 + 0.5 * (max === min ? 1 : (b.v - min) / (max - min)));
      b.off = (sp - b.d) / 2;
      Object.assign(b.el.style, { width: b.d + 'px', height: b.d + 'px', top: (h / 2 - b.d / 2) + 'px' });
      b.el.querySelector('.b').style.fontSize = Math.max(11, b.d * 0.36) + 'px';
      place(b, i, 0);
    });
  }
  function place(b, slot, lift) {
    b.el.style.transform = `translate(${slot * sp + b.off}px,${lift}px)`;
  }
  function setDur(ms) { arr.forEach(b => b.el.style.transitionDuration = ms + 'ms'); }

  function build() {
    stage.innerHTML = '';
    let list;
    if (custom) list = custom;
    else {
      const n = +countEl.value, vals = new Set();
      while (vals.size < n) vals.add(5 + Math.floor(Math.random() * 95));
      list = [...vals].sort(() => Math.random() - 0.5);
    }
    arr = list.map(v => {
      const el = document.createElement('div');
      el.className = 'bubble';
      el.innerHTML = `<div class="b" style="animation-delay:${(-Math.random()*3.4).toFixed(2)}s">${v}</div>`;
      stage.appendChild(el);
      return { v, el };
    });
    cmp = swp = pass = 0; gen = sorter(); playing = false; busy = false; finished = false;
    playBtn.textContent = 'Play'; playBtn.disabled = stepBtn.disabled = false;
    stats(); layout();
    status.textContent = 'Press Play to start sorting.';
  }
  function stats() { $('sPass').textContent = pass; $('sCmp').textContent = cmp; $('sSwap').textContent = swp; }

  function* sorter() {
    const n = arr.length;
    for (let i = n - 1; i > 0; i--) {
      let swapped = false; pass++;
      for (let j = 0; j < i; j++) {
        yield { t: 'cmp', j };
        if (arr[j].v > arr[j + 1].v) { yield { t: 'swap', j }; swapped = true; }
      }
      yield { t: 'settle', i };
      if (!swapped) { yield { t: 'all', upto: i - 1 }; return; }
    }
    yield { t: 'all', upto: 0 };
  }

  async function exec(a) {
    const my = arr;
    const d = dur();
    setDur(d / 3);
    if (a.t === 'cmp') {
      const x = arr[a.j], y = arr[a.j + 1];
      x.el.classList.add('cmp'); y.el.classList.add('cmp');
      cmp++; stats();
      status.textContent = `Is ${x.v} bigger than ${y.v}?`;
      await sleep(d * 0.6);
      if (x.v <= y.v) {
        status.textContent = `${x.v} ≤ ${y.v}, so they stay put.`;
        await sleep(d * 0.3);
        x.el.classList.remove('cmp'); y.el.classList.remove('cmp');
      }
    } else if (a.t === 'swap') {
      const j = a.j, x = arr[j], y = arr[j + 1], lift = Math.min(sp * 0.9, 70);
      status.textContent = `Yes. ${x.v} and ${y.v} trade places.`;
      place(x, j, -lift); place(y, j + 1, lift);        // part ways
      await sleep(d / 3);
      place(x, j + 1, -lift); place(y, j, lift);        // cross over
      await sleep(d / 3);
      place(x, j + 1, 0); place(y, j, 0);               // settle
      await sleep(d / 3);
      if (arr !== my) return;
      arr[j] = y; arr[j + 1] = x; swp++; stats();
      x.el.classList.remove('cmp'); y.el.classList.remove('cmp');
    } else if (a.t === 'settle') {
      const b = arr[a.i];
      b.el.classList.add('done', 'pop');
      status.textContent = `${b.v} is the biggest left, so it is in its final spot.`;
      await sleep(d * 0.6);
      b.el.classList.remove('pop');
    } else if (a.t === 'all') {
      for (let k = 0; k <= a.upto; k++) arr[k].el.classList.add('done');
      finish();
    }
  }
  function finish() {
    finished = true; playing = false;
    playBtn.textContent = 'Play'; playBtn.disabled = stepBtn.disabled = true;
    status.textContent = `Sorted in ${pass} passes, ${cmp} comparisons and ${swp} swaps.`;
    arr.forEach((b, i) => setTimeout(() => { b.el.classList.add('pop'); }, i * 60));
  }

  async function advance() {
    if (busy || finished) return;
    busy = true;
    const r = gen.next();
    if (!r.done) await exec(r.value);
    busy = false;
  }
  async function loop() {
    while (playing && !finished) await advance();
  }

  playBtn.onclick = () => {
    if (finished) return;
    playing = !playing;
    playBtn.textContent = playing ? 'Pause' : 'Play';
    if (playing) loop();
  };
  stepBtn.onclick = () => { playing = false; playBtn.textContent = 'Play'; advance(); };
  const numsEl = $('nums');
  function applyNums() {
    const parts = numsEl.value.split(/[\s,;]+/).filter(Boolean);
    const list = parts.map(Number);
    if (parts.length < 2 || parts.length > 25 || list.some(x => !Number.isFinite(x))) {
      status.textContent = 'Enter 2 to 25 numbers separated by commas or spaces, like 42, 7, 19.';
      return;
    }
    custom = list; build();
    status.textContent = list.length + ' bubbles ready. Press Play or Step.';
  }
  $('apply').onclick = applyNums;
  numsEl.onkeydown = e => { if (e.key === 'Enter') applyNums(); };
  shuffleBtn.onclick = () => { if (custom) custom.sort(() => Math.random() - 0.5); build(); };
  countEl.oninput = () => { custom = null; numsEl.value = ''; build(); };
  let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { setDur(0); layout(); }, 120); });

  build();
})();
