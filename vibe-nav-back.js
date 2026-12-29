;(function vibeNavBackRuntime(APP_NAME, ACCENT) {
  if (window.__vibeNavBackInit) return;
  window.__vibeNavBackInit = true;

  const MAX = 20, KEY = 'vibe_nav_back_v1:' + APP_NAME;
  const SKIP_RE = /^(close|cancel|delete|remove|save|apply|run|clear|copy|rescan|scanning|refresh|reset|launch|install|undo|redo|ok|yes|no|add|sync|sync pcs|inspect|retry|\+|x)$/i;
  const SOLID_BG_RE = /(?:^|\s)bg-(?:\[#[^\]]+\]|green-[45]00|cyan-[45]00|sky-[45]00|amber-[45]00|orange-[45]00|emerald-[45]00|purple-[45]00|indigo-[45]00)(?=\s|$)/;
  const fnMap = new Map();
  let fnSeq = 1, replaying = false, lastPushAt = 0, cur = null, btnEl = null, hostEl = null, rafId = 0, syncRaf = 0;
  const curUrl = () => location.pathname + location.search + location.hash;
  let lastUrl = curUrl();

  const loadStack = () => { try { const a = JSON.parse(sessionStorage.getItem(KEY) || '[]'); return Array.isArray(a) ? a.slice(-MAX) : []; } catch { return []; } };
  let stack = loadStack();
  const saveStack = () => { try { sessionStorage.setItem(KEY, JSON.stringify(stack.filter((x) => x.kind !== 'fn').slice(-MAX))); } catch {} };

  const normText = (el) => String(el?.innerText || el?.textContent || '').replace(/\(\s*\d+\s*\)/g, '').replace(/[^\w\s./&+-]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 48);
  const isSkipBtn = (el) => {
    if (!el || el.disabled || el.closest('#vibe-nav-back-host') || el.hasAttribute('data-vibe-no-nav')) return true;
    const raw = String(el.innerText || el.textContent || ''), txt = normText(el), tip = String(el.dataset?.vibeTip || el.getAttribute('title') || '');
    if (!txt || txt.length > 42 || SKIP_RE.test(txt)) return true;
    if (el.tagName === 'A' && el.target === '_blank') return true;
    return /\u2197/.test(raw) || /^(launch|open download|refresh|rescan)\b/i.test(tip);
  };
  const isActiveEl = (el) => {
    if (!el) return false;
    const cls = String(el.className || '');
    return el.getAttribute('aria-selected') === 'true' || el.getAttribute('aria-pressed') === 'true' || el.hasAttribute('aria-current') || /\b(text-black|active|border-b-2)\b/.test(cls) || SOLID_BG_RE.test(cls);
  };

  const snapEl = (el) => ({ kind: 'tab', url: curUrl(), label: normText(el), text: normText(el) });
  const sameEntry = (a, b) => Boolean(a && b && a.kind === b.kind && a.url === b.url && a.text === b.text);
  const pushHistory = (entry) => {
    if (!entry || replaying) return;
    const now = Date.now(), top = stack[stack.length - 1];
    if (sameEntry(top, entry) || (now - lastPushAt < 140 && sameEntry(top, entry))) return;
    stack.push(entry); if (stack.length > MAX) stack = stack.slice(-MAX);
    lastPushAt = now; saveStack(); renderBtn();
  };

  const findActiveNav = () => {
    for (const sel of ['nav button, nav a, [role="tablist"] [role="tab"]', 'aside button, header button, header a']) {
      const hit = Array.from(document.querySelectorAll(sel)).find((el) => !isSkipBtn(el) && isActiveEl(el));
      if (hit) return hit;
    }
    return null;
  };
  const findTarget = (entry) => {
    if (!entry?.text) return null;
    const cands = Array.from(document.querySelectorAll('nav button, nav a, [role="tab"], [data-vibe-nav], header button, aside button, button'));
    return cands.find((el) => !el.closest('#vibe-nav-back-host') && !el.disabled && normText(el) === entry.text) || null;
  };

  const syncActiveNav = () => {
    if (replaying) return;
    const active = findActiveNav(); if (!active) return;
    const next = snapEl(active);
    if (!cur) { cur = next; return; }
    if (!sameEntry(cur, next)) { pushHistory(cur); cur = next; }
  };
  const scheduleSync = () => { if (!syncRaf) syncRaf = requestAnimationFrame(() => { syncRaf = 0; syncActiveNav(); }); };

  const goBack = () => {
    while (stack.length) {
      const prev = stack.pop();
      if (cur && sameEntry(prev, cur)) continue;
      saveStack(); renderBtn(); replaying = true;
      try {
        if (prev.kind === 'fn' && fnMap.has(prev.fnId)) { fnMap.get(prev.fnId)(); fnMap.delete(prev.fnId); }
        else {
          if (prev.url && prev.url !== curUrl()) { history.pushState(null, '', prev.url); window.dispatchEvent(new PopStateEvent('popstate')); window.dispatchEvent(new HashChangeEvent('hashchange')); }
          if (prev.kind === 'tab') { const el = findTarget(prev); if (el) el.click(); }
        }
        cur = prev; lastUrl = curUrl();
      } finally { setTimeout(() => { replaying = false; syncActiveNav(); }, 280); }
      return;
    }
    saveStack(); renderBtn();
  };

  const ensureHeadStyle = () => {
    if (!document.head || document.getElementById('vibe-nav-back-css')) return;
    const st = document.createElement('style'); st.id = 'vibe-nav-back-css';
    st.textContent = 'body[data-vibe-back-pad="root"]>#root>:first-child,body[data-vibe-back-pad="root"]>#app>:first-child,body[data-vibe-back-pad="root"]>main:first-child{padding-top:44px!important}';
    document.head.appendChild(st);
  };

  const adjustTopClearance = () => {
    if (!hostEl || !document.body) return;
    ensureHeadStyle();
    const hdr = document.querySelector('header, [role="banner"]'), h1 = document.querySelector('header h1, header h2, main h1, h1');
    const hdrCs = hdr ? getComputedStyle(hdr) : null, hdrDocTop = hdr ? hdr.getBoundingClientRect().top + window.scrollY : 999;
    if (hdr && hdrDocTop < 90 && (hdrCs.position === 'sticky' || hdrCs.position === 'fixed')) {
      document.body.dataset.vibeBackPad = 'header';
      if (!hdr.dataset.vibeOrigPt) hdr.dataset.vibeOrigPt = String(parseFloat(hdrCs.paddingTop) || 0);
      hdr.style.paddingTop = Math.max(parseFloat(hdr.dataset.vibeOrigPt) || 0, 42) + 'px'; hdr.style.height = 'auto';
      hostEl.style.position = 'fixed'; hostEl.style.top = '8px';
    } else {
      document.body.dataset.vibeBackPad = 'root'; hostEl.style.position = 'absolute'; hostEl.style.top = '10px';
      const ref = h1 || hdr;
      if (ref && hdr) { const baseTop = ref.getBoundingClientRect().top + window.scrollY - (parseFloat(hdr.style.marginTop) || 0); hdr.style.marginTop = baseTop < 44 ? Math.ceil(44 - baseTop) + 'px' : ''; }
    }
    const leftEdge = hdr ? window.scrollX + hdr.getBoundingClientRect().left + (parseFloat(hdrCs.paddingLeft) || 0) : (h1 ? window.scrollX + h1.getBoundingClientRect().left : 16);
    hostEl.style.left = Math.max(12, Math.min(96, Math.round(leftEdge || 16))) + 'px';
  };
  const scheduleAdjust = () => { if (!rafId) rafId = requestAnimationFrame(() => { rafId = 0; adjustTopClearance(); }); };

  const renderBtn = () => {
    if (!btnEl) return;
    const n = stack.length, prev = n ? stack[n - 1] : null;
    btnEl.disabled = n === 0; btnEl.style.opacity = n ? '0.96' : '0.35'; btnEl.style.cursor = n ? 'pointer' : 'default'; btnEl.style.borderColor = n ? ACCENT : '#3f3f46';
    btnEl.title = prev ? `Back to ${prev.label || prev.url} \u00B7 Alt+Left` : 'No previous view yet';
    scheduleAdjust();
  };

  const mountTooltips = () => {
    if (!document.body || document.getElementById('vibe-hover-tip')) return;
    const tip = document.createElement('div'); tip.id = 'vibe-hover-tip';
    tip.style.cssText = `position:fixed;z-index:2147483640;pointer-events:none;max-width:300px;padding:5px 9px;border-radius:6px;border:1px solid ${ACCENT};background:rgba(9,9,11,.96);color:#f4f4f5;font:500 11px/1.35 ui-monospace,Consolas,monospace;box-shadow:0 8px 24px rgba(0,0,0,.7);opacity:0;transition:opacity .12s;white-space:normal;word-break:break-word;display:none`;
    document.body.appendChild(tip);
    let timer = 0, activeEl = null;
    const hide = () => { clearTimeout(timer); activeEl = null; tip.style.opacity = '0'; tip.style.display = 'none'; };
    const getTip = (el) => { const n = el.getAttribute('title'); if (n) { el.dataset.vibeTip = n; el.removeAttribute('title'); } const raw = (el.dataset.vibeTip || el.getAttribute('aria-label') || '').trim(); if (!raw) return ''; const vis = String(el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim(); return raw.toLowerCase() === vis.toLowerCase() ? '' : raw; };
    const show = (el) => { const text = getTip(el); if (!text) return; tip.textContent = text; tip.style.display = 'block'; const r = el.getBoundingClientRect(), tr = tip.getBoundingClientRect(); let left = r.left + (r.width - tr.width) / 2, top = r.bottom + 8; if (top + tr.height > window.innerHeight - 8) top = r.top - tr.height - 8; tip.style.left = Math.round(Math.max(8, Math.min(window.innerWidth - tr.width - 8, left))) + 'px'; tip.style.top = Math.round(Math.max(8, top)) + 'px'; tip.style.opacity = '1'; };
    document.addEventListener('mouseover', (e) => { const el = e.target?.closest?.('[title], [data-vibe-tip], [aria-label]'); if (!el || el.closest('#vibe-hover-tip')) { if (activeEl) hide(); return; } if (el === activeEl) return; hide(); activeEl = el; if (getTip(el)) timer = setTimeout(() => { if (activeEl === el && document.contains(el)) show(el); }, 180); }, true);
    document.addEventListener('mouseout', (e) => { if (activeEl && !activeEl.contains(e.relatedTarget)) hide(); }, true);
    for (const ev of ['mousedown', 'scroll', 'keydown']) window.addEventListener(ev, hide, true);
  };

  const mountUI = () => {
    ensureHeadStyle(); mountTooltips();
    if (!document.body || document.getElementById('vibe-nav-back-host')) return;
    if (!document.body.dataset.vibeBackPad) document.body.dataset.vibeBackPad = 'root';
    hostEl = document.createElement('div'); hostEl.id = 'vibe-nav-back-host'; hostEl.style.cssText = 'position:absolute;left:16px;top:10px;z-index:2147483000;pointer-events:auto;';
    const shadow = hostEl.attachShadow({ mode: 'open' });
    shadow.innerHTML = `<style>button{all:unset;box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;width:30px;height:26px;border-radius:7px;border:1px solid #3f3f46;background:rgba(10,10,12,.92);color:#f4f4f5;font:700 13px/1 ui-monospace,Consolas,monospace;backdrop-filter:blur(6px);box-shadow:0 4px 14px rgba(0,0,0,.55);transition:all .15s}button:not(:disabled):hover{background:${ACCENT};color:#000}</style><button type="button" id="b" aria-label="Go back to previous view"><span>\u2190</span></button>`;
    btnEl = shadow.getElementById('b'); btnEl.addEventListener('click', (e) => { e.stopPropagation(); goBack(); });
    document.body.appendChild(hostEl);
    new MutationObserver(() => { scheduleAdjust(); scheduleSync(); }).observe(document.getElementById('root') || document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'aria-selected', 'aria-current'] });
    renderBtn();
  };

  const watchStudioRestart = () => {
    if (!['localhost', '127.0.0.1'].includes(location.hostname) || location.port === '3330') return;
    let curBoot = '', waiting = false, downSince = 0, lastWakeAt = 0;
    const waitAndReload = async (rid, oldBoot) => {
      if (waiting || (rid && sessionStorage.getItem('vibe_reloaded_rid') === rid)) return;
      waiting = true; const deadline = Date.now() + 28000; await new Promise((r) => setTimeout(r, 1100));
      while (Date.now() < deadline) {
        try { const h = await fetch('http://localhost:3333/api/studio/health', { cache: 'no-store' }); if (h.ok) { const hd = await h.json(); if (hd.ok && hd.appsReady !== false && (!oldBoot || hd.bootId !== oldBoot)) { const self = await fetch(location.origin + '/', { cache: 'no-store' }); if (self.ok) { const tag = rid || hd.restartId; if (tag) sessionStorage.setItem('vibe_reloaded_rid', tag); location.reload(); return; } } } } catch {}
        await new Promise((r) => setTimeout(r, 500));
      }
      waiting = false;
    };
    setInterval(async () => {
      if (waiting || document.hidden) return;
      try { const r = await fetch(location.origin + '/', { cache: 'no-store' }); if (r.ok && downSince) { downSince = 0; location.reload(); } else if (r.ok) downSince = 0; }
      catch {
        if (!downSince) downSince = Date.now();
        if (Date.now() - lastWakeAt > 9000) {
          lastWakeAt = Date.now();
          fetch('http://localhost:3333/api/preview/ensure', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ appName: APP_NAME, port: Number(location.port) || 0 }) }).catch(() => {});
        }
      }
    }, 3000);
    try { const es = new EventSource('http://localhost:3333/api/events'); es.addEventListener('studio-boot', (e) => { const d = JSON.parse(e.data || '{}'); if (!curBoot && d.bootId) curBoot = d.bootId; if (d.restartId) waitAndReload(d.restartId, ''); }); es.addEventListener('studio-restarting', (e) => { const d = JSON.parse(e.data || '{}'); waitAndReload(d.restartId || '', d.bootId || curBoot); }); es.addEventListener('studio-restart-complete', (e) => { const d = JSON.parse(e.data || '{}'); if (d.restartId) waitAndReload(d.restartId, ''); }); } catch {}
  };

  const onUrlChange = () => { const nextUrl = curUrl(); if (replaying || nextUrl === lastUrl) { lastUrl = nextUrl; return; } pushHistory(cur || { kind: 'url', url: lastUrl, label: lastUrl, text: '' }); lastUrl = nextUrl; cur = { kind: 'url', url: nextUrl, label: nextUrl, text: '' }; };
  for (const m of ['pushState', 'replaceState']) { const orig = history[m]; history[m] = function (...args) { const r = orig.apply(this, args); if (m === 'pushState') onUrlChange(); else lastUrl = curUrl(); return r; }; }
  window.addEventListener('hashchange', onUrlChange); window.addEventListener('popstate', onUrlChange); window.addEventListener('resize', scheduleAdjust);
  window.addEventListener('keydown', (e) => { if (e.altKey && e.key === 'ArrowLeft') { e.preventDefault(); goBack(); } });
  window.__vibeNavBack = { back: goBack, getHistory: () => stack.slice(), push: (label, restoreFn) => { const id = fnSeq++; if (typeof restoreFn === 'function') fnMap.set(id, restoreFn); pushHistory({ kind: 'fn', fnId: id, url: curUrl(), label: String(label || 'Previous view'), text: '' }); } };

  ensureHeadStyle();
  const boot = () => { mountUI(); adjustTopClearance(); watchStudioRestart(); setTimeout(() => { syncActiveNav(); adjustTopClearance(); }, 450); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
  setTimeout(() => { mountUI(); syncActiveNav(); adjustTopClearance(); }, 1300);
})("Z-BOWERACCOUNTING","#C8B6EE");
