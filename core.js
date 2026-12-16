/* ============================================================
   共用程式：資料定義、圖片載入、Firebase／示範模式資料層
   （學生頁與老師管理頁共用）
   ============================================================ */
(function () {
  const CFG = window.APP_CONFIG;
  const CLASSES = CFG.classes;
  const GROUP_IDS = ['g1', 'g2', 'g3', 'g4', 'g5', 'g6'];
  const MAX_TEXT = 300;
  const isDemo = /^YOUR_/.test(CFG.firebase.apiKey);

  /* 6 種青春期心理變化（順序＝圖卡編號）。base 是圖片路徑（不含副檔名） */
  const CHANGES = [
    { id: 'anxiety',      name: '對生理發展感到焦慮', base: 'images/card1-anxiety',      color: '#E8775A' },
    { id: 'independence', name: '在依賴與獨立間徘徊', base: 'images/card2-independence', color: '#3F83B5' },
    { id: 'mood',         name: '情緒不穩定',         base: 'images/card3-mood',         color: '#9A74C2' },
    { id: 'idol',         name: '崇拜偶像',           base: 'images/card4-idol',         color: '#E2A32B' },
    { id: 'friends',      name: '以朋友為重',         base: 'images/card5-friends',      color: '#3FA67E' },
    { id: 'audience',     name: '想像觀眾',           base: 'images/card6-audience',     color: '#D8648C' }
  ];
  const sceneBase = n => 'images/scene' + n;

  /* ---------- 小工具 ---------- */
  function h(tag, props, ...kids) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(props || {})) {
      if (k === 'class') e.className = v;
      else if (k === 'style') e.style.cssText = v;
      else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else if (v === true) e.setAttribute(k, '');
      else if (v !== false && v != null) e.setAttribute(k, v);
    }
    for (const k of kids.flat()) {
      if (k == null || k === false) continue;
      e.append(k.nodeType ? k : document.createTextNode(String(k)));
    }
    return e;
  }

  let toastTimer = 0;
  function toast(msg) {
    document.querySelectorAll('.toast').forEach(t => t.remove());
    const t = h('div', { class: 'toast' }, msg);
    document.body.append(t);
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.remove(), 2600);
  }

  const STATUS = { idle: '尚未開始', doing: '進行中', done: '已完成' };
  function statusOf(d) {
    if (!d) return 'idle';
    const c = (d.cards || []).length > 0;
    const t = (d.text || '').trim().length > 0;
    return c && t ? 'done' : (c || t ? 'doing' : 'idle');
  }
  function fmtTime(ms) {
    if (!ms) return '';
    const d = new Date(ms);
    return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }

  /* ---------- 圖片：自動嘗試 jpg / png / webp，找不到就顯示提示圖 ---------- */
  function placeholder(label) {
    return 'data:image/svg+xml;utf8,' + encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="560" viewBox="0 0 800 560">' +
      '<rect width="800" height="560" fill="#E9E3D8"/>' +
      '<text x="400" y="290" text-anchor="middle" font-family="sans-serif" font-size="30" fill="#8A8374">' + label + '</text></svg>');
  }
  function setImg(img, base, kind) {
    const exts = kind === 'card' ? ['png', 'jpg', 'webp', 'jpeg'] : ['jpg', 'png', 'webp', 'jpeg'];
    let i = 0;
    img.onerror = () => {
      i++;
      if (i < exts.length) img.src = base + '.' + exts[i];
      else { img.onerror = null; img.src = placeholder('找不到圖片 ' + base.split('/').pop()); }
    };
    img.draggable = false;
    img.src = base + '.' + exts[0];
    return img;
  }
  /* ---------- 縮圖：把大圖先縮成適合螢幕的小圖再顯示（滑動才會順） ----------
     原圖 PNG 常有好幾 MB，iPad 每次滑動都要重新縮放解碼，會很卡。
     這裡在第一次載入時縮成小圖（只做一次、最多同時處理 2 張），之後都用小圖。
     點開放大看圖時，仍然使用原圖。 */
  const thumbCache = new Map();
  const jobs = [];
  let running = 0;
  function pump() {
    while (running < 2 && jobs.length) {
      const job = jobs.shift(); running++;
      job().finally(() => { running--; pump(); });
    }
  }
  function schedule(fn) {
    return new Promise((res, rej) => { jobs.push(() => fn().then(res, rej)); pump(); });
  }
  function loadFirst(base, kind) {
    const exts = kind === 'card' ? ['png', 'jpg', 'webp', 'jpeg'] : ['jpg', 'png', 'webp', 'jpeg'];
    return new Promise((res, rej) => {
      let i = 0;
      const im = new Image();
      im.onload = () => res(im);
      im.onerror = () => { i++; if (i < exts.length) im.src = base + '.' + exts[i]; else rej(new Error('not found')); };
      im.src = base + '.' + exts[0];
    });
  }
  function makeThumb(base, kind, maxW) {
    const key = base + '|' + maxW;
    if (!thumbCache.has(key)) {
      thumbCache.set(key, schedule(async () => {
        const im = await loadFirst(base, kind);
        const w0 = im.naturalWidth, h0 = im.naturalHeight;
        if (!w0 || w0 <= maxW * 1.15) return im.src;           // 本來就夠小，直接用原圖
        const isCard = kind === 'card';                         // 圖卡可能有透明背景，維持 PNG
        let src = im, sw = w0, sh = h0;
        const tw = maxW, th = Math.round(h0 * maxW / w0);
        while (sw / 2 > tw) {                                   // 一次縮一半，比較不會有鋸齒
          const c = document.createElement('canvas');
          c.width = Math.round(sw / 2); c.height = Math.round(sh / 2);
          const x = c.getContext('2d'); x.imageSmoothingQuality = 'high';
          x.drawImage(src, 0, 0, c.width, c.height);
          src = c; sw = c.width; sh = c.height;
        }
        const out = document.createElement('canvas');
        out.width = tw; out.height = th;
        const ctx = out.getContext('2d'); ctx.imageSmoothingQuality = 'high';
        if (!isCard) { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, tw, th); }
        ctx.drawImage(src, 0, 0, tw, th);
        const blob = await new Promise(r => out.toBlob(r, isCard ? 'image/png' : 'image/jpeg', 0.9));
        if (!blob) throw new Error('toBlob failed');
        return URL.createObjectURL(blob);
      }));
    }
    return thumbCache.get(key);
  }

  /* maxW 有給＝縮圖版（畫面上的小圖用）；不給＝原圖版（放大看圖用） */
  function mkImg(base, kind, alt, maxW) {
    const im = new Image();
    im.alt = alt || '';
    im.decoding = 'async';
    im.draggable = false;
    if (!maxW) return setImg(im, base, kind);
    makeThumb(base, kind, maxW).then(u => { im.src = u; }).catch(() => setImg(im, base, kind));
    return im;
  }

  /* ---------- 點圖放大：雙指縮放、單指拖曳、連點兩下放大／還原 ----------
     不使用瀏覽器內建的頁面縮放（那會整個網頁一起縮放），改成自己處理手勢。 */
  function openLightbox(base, title) {
    const MIN = 1, MAX = 6;
    let s = 1, tx = 0, ty = 0;
    const pts = new Map();
    let pinch = null, pan = null, start = null, moved = false, lastTap = 0, lastX = 0, lastY = 0;

    const img = mkImg(base, 'scene', title);                 // 原圖
    const stage = h('div', { class: 'lb-stage' }, img);
    const zlab = h('b', { class: 'lb-zoom' }, '100%');
    const mkBtn = (txt, fn, cls) => h('button', { class: 'btn lb-btn ' + (cls || ''), onclick: fn }, txt);
    const box = h('div', { class: 'lb' },
      h('div', { class: 'lb-bar' },
        h('span', { class: 'lb-title' }, title || ''),
        h('small', {}, '兩指縮放　單指拖曳　連點兩下放大'),
        mkBtn('－', () => zoomCenter(1 / 1.5)), zlab, mkBtn('＋', () => zoomCenter(1.5)),
        mkBtn('還原', reset), mkBtn('關閉', close, 'solid')),
      stage);

    const rect = () => stage.getBoundingClientRect();
    function apply() {
      const r = rect();
      tx = Math.min(0, Math.max(r.width - r.width * s, tx));
      ty = Math.min(0, Math.max(r.height - r.height * s, ty));
      img.style.transform = 'translate(' + tx + 'px,' + ty + 'px) scale(' + s + ')';
      zlab.textContent = Math.round(s * 100) + '%';
    }
    function zoomAt(cx, cy, ns) {
      ns = Math.min(MAX, Math.max(MIN, ns));
      const k = ns / s;
      tx = cx - (cx - tx) * k; ty = cy - (cy - ty) * k; s = ns; apply();
    }
    function zoomCenter(f) { const r = rect(); zoomAt(r.width / 2, r.height / 2, s * f); }
    function reset() { s = 1; tx = 0; ty = 0; apply(); }

    function startPinch() {
      const [a, b] = [...pts.values()], r = rect();
      pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, s, tx, ty, mx: (a.x + b.x) / 2 - r.left, my: (a.y + b.y) / 2 - r.top };
      pan = null;
    }
    function doPinch() {
      const [a, b] = [...pts.values()], r = rect();
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      const mx = (a.x + b.x) / 2 - r.left, my = (a.y + b.y) / 2 - r.top;
      const ns = Math.min(MAX, Math.max(MIN, pinch.s * d / pinch.d));
      tx = mx - ((pinch.mx - pinch.tx) / pinch.s) * ns;
      ty = my - ((pinch.my - pinch.ty) / pinch.s) * ns;
      s = ns; apply();
    }

    stage.addEventListener('pointerdown', e => {
      try { stage.setPointerCapture(e.pointerId); } catch (_) {}
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size === 2) { startPinch(); moved = true; }
      else if (pts.size === 1) { pan = { x: e.clientX, y: e.clientY, tx, ty }; start = { x: e.clientX, y: e.clientY }; moved = false; }
    });
    stage.addEventListener('pointermove', e => {
      if (!pts.has(e.pointerId)) return;
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size >= 2 && pinch) doPinch();
      else if (pts.size === 1 && pan) {
        if (start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 8) moved = true;
        if (s > 1) { tx = pan.tx + (e.clientX - pan.x); ty = pan.ty + (e.clientY - pan.y); apply(); }
      }
    });
    function up(e) {
      if (!pts.has(e.pointerId)) return;
      const wasSingle = pts.size === 1;
      pts.delete(e.pointerId);
      try { stage.releasePointerCapture(e.pointerId); } catch (_) {}
      if (pts.size === 1) {                      // 兩指變一指：改成拖曳
        const p = [...pts.values()][0];
        pan = { x: p.x, y: p.y, tx, ty }; pinch = null; start = null;
      } else if (pts.size === 0) {
        pinch = null; pan = null;
        if (wasSingle && !moved && e.type === 'pointerup') {           // 輕點：判斷是不是連點兩下
          const now = Date.now(), r = rect();
          if (now - lastTap < 320 && Math.hypot(e.clientX - lastX, e.clientY - lastY) < 40) {
            if (s > 1.05) reset(); else zoomAt(e.clientX - r.left, e.clientY - r.top, 2.6);
            lastTap = 0;
          } else { lastTap = now; lastX = e.clientX; lastY = e.clientY; }
        }
      }
    }
    stage.addEventListener('pointerup', up);
    stage.addEventListener('pointercancel', up);
    stage.addEventListener('lostpointercapture', e => { pts.delete(e.pointerId); if (pts.size < 2) pinch = null; if (!pts.size) pan = null; });
    stage.addEventListener('wheel', e => {                   // 電腦滑鼠滾輪／觸控板
      e.preventDefault();
      const r = rect();
      zoomAt(e.clientX - r.left, e.clientY - r.top, s * Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0025)));
    }, { passive: false });
    // iPad Safari 系列的整頁縮放手勢，在放大畫面中一律擋掉
    ['gesturestart', 'gesturechange', 'gestureend'].forEach(t => box.addEventListener(t, e => e.preventDefault()));

    const onKey = e => { if (e.key === 'Escape') close(); };
    const onResize = () => apply();
    function close() {
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', onResize);
      document.body.classList.remove('lb-open');
      box.remove();
    }
    document.addEventListener('keydown', onKey);
    window.addEventListener('resize', onResize);
    document.body.classList.add('lb-open');
    document.body.append(box);
    apply();
  }

  /* ---------- 情境文字（內容在 scenes.js） ---------- */
  const SCENE_TEXTS = window.SCENE_TEXTS || [];
  const sceneText = n => SCENE_TEXTS[n - 1] || '';

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  /* ---------- 資料層 A：示範模式（存在這台裝置的 localStorage） ---------- */
  const DEMO_KEY = 'puberty-demo-db';
  const demoListeners = new Set();
  const demoRead = () => { try { return JSON.parse(localStorage.getItem(DEMO_KEY)) || {}; } catch (e) { return {}; } };
  const demoWrite = o => { localStorage.setItem(DEMO_KEY, JSON.stringify(o)); demoListeners.forEach(f => f()); };
  window.addEventListener('storage', e => { if (e.key === DEMO_KEY) demoListeners.forEach(f => f()); });

  /* ---------- 資料層 B：Firebase Firestore ---------- */
  const FB = 'https://www.gstatic.com/firebasejs/10.14.1/';
  let fbP = null;
  function getFB() {
    if (!fbP) {
      fbP = (async () => {
        const [A, F] = await Promise.all([import(FB + 'firebase-app.js'), import(FB + 'firebase-firestore.js')]);
        const app = A.initializeApp(CFG.firebase);
        // 自動偵測網路環境，必要時改用長輪詢，學校網路比較穩
        const db = F.initializeFirestore(app, { experimentalAutoDetectLongPolling: true });
        return { app, db, F };
      })();
    }
    return fbP;
  }
  const toMap = (snap) => {
    const m = {};
    snap.forEach(d => {
      const v = d.data({ serverTimestamps: 'estimate' });
      m[d.id] = {
        cards: Array.isArray(v.cards) ? v.cards : [],
        text: typeof v.text === 'string' ? v.text : '',
        updatedAt: v.updatedAt && v.updatedAt.toMillis ? v.updatedAt.toMillis() : 0
      };
    });
    return m;
  };

  /* 即時監看一個班：cb(map) 會在每次有變動時被呼叫。回傳「取消監看」函式 */
  function watchClass(cls, cb, onErr) {
    if (isDemo) {
      const push = () => cb(demoRead()[cls] || {});
      demoListeners.add(push);
      setTimeout(push, 0);
      return () => demoListeners.delete(push);
    }
    let unsub = () => {}, dead = false;
    getFB().then(({ db, F }) => {
      if (dead) return;
      unsub = F.onSnapshot(F.collection(db, 'classes', cls, 'groups'),
        snap => cb(toMap(snap)),
        err => onErr && onErr(err));
    }).catch(err => onErr && onErr(err));
    return () => { dead = true; unsub(); };
  }

  async function readClass(cls) {
    if (isDemo) return demoRead()[cls] || {};
    const { db, F } = await getFB();
    return toMap(await F.getDocs(F.collection(db, 'classes', cls, 'groups')));
  }

  async function saveGroup(cls, gid, data) {
    if (isDemo) {
      const o = demoRead();
      if (!o[cls]) o[cls] = {};
      o[cls][gid] = { cards: data.cards, text: data.text, updatedAt: Date.now() };
      demoWrite(o);
      return;
    }
    const { db, F } = await getFB();
    await F.setDoc(F.doc(db, 'classes', cls, 'groups', gid),
      { cards: data.cards, text: data.text, updatedAt: F.serverTimestamp() });
  }

  async function deleteGroups(cls, gids) {
    if (isDemo) {
      const o = demoRead();
      gids.forEach(g => { if (o[cls]) delete o[cls][g]; });
      demoWrite(o);
      return;
    }
    const { db, F } = await getFB();
    const b = F.writeBatch(db);
    gids.forEach(g => b.delete(F.doc(db, 'classes', cls, 'groups', g)));
    await b.commit();
  }

  /* 老師登入（只有「重置／清空」需要，用 Google 帳號） */
  async function teacherLogin() {
    if (isDemo) return true;
    const { app } = await getFB();
    const A = await import(FB + 'firebase-auth.js');
    const auth = A.getAuth(app);
    if (auth.authStateReady) await auth.authStateReady();
    if (auth.currentUser) return true;
    const r = await A.signInWithPopup(auth, new A.GoogleAuthProvider());
    return !!r.user;
  }

  window.Core = {
    CLASSES, GROUP_IDS, CHANGES, MAX_TEXT, isDemo, STATUS,
    h, toast, statusOf, fmtTime, sceneBase, mkImg, setImg, openLightbox, sceneText, shuffle,
    watchClass, readClass, saveGroup, deleteGroups, teacherLogin
  };
})();
