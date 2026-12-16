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
  function mkImg(base, kind, alt) {
    const im = new Image();
    im.alt = alt || '';
    im.decoding = 'async';
    return setImg(im, base, kind);
  }

  /* 點圖放大（情境漫畫文字很小，需要放大看） */
  function openLightbox(base, title) {
    const img = mkImg(base, 'scene', title);
    const box = h('div', { class: 'lb' },
      h('div', { class: 'lb-bar' },
        h('span', {}, title || ''),
        h('small', {}, '點圖片可放大／縮小'),
        h('button', { class: 'btn', onclick: () => box.remove() }, '關閉')),
      h('div', { class: 'lb-scroll' }, img));
    img.addEventListener('click', () => box.classList.toggle('zoom'));
    document.body.append(box);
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
    h, toast, statusOf, fmtTime, sceneBase, mkImg, setImg, openLightbox,
    watchClass, readClass, saveGroup, deleteGroups, teacherLogin
  };
})();
