/* =========================================================
 * 쇼핑 연결 (에이블리 · 29CM · 쿠팡)
 * - 모든 쇼핑 링크는 제휴 리다이렉트(/api/go)를 거쳐 수수료 추적 링크로 이동
 * - Supabase 설정 시 클릭 수를 기록해 어떤 코디가 구매로 이어지는지 분석
 * ========================================================= */
(function () {
  const cfg = window.SHOP_CONFIG || {};
  const PLATFORMS = [
    { key: 'ably', name: '에이블리', ico: 'a', direct: (q) => `https://m.a-bly.com/search?keyword=${q}` },
    { key: 'c29', name: '29CM', ico: '29', direct: (q) => `https://www.29cm.co.kr/store/search?keyword=${q}` },
    { key: 'coupang', name: '쿠팡', ico: 'C', direct: (q) => `https://www.coupang.com/np/search?q=${q}` },
  ];
  const arrow = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M9 7h8v8"/></svg>';

  function href(p, q) {
    const e = encodeURIComponent(q);
    return cfg.redirect ? `${cfg.redirect}?p=${p.key}&q=${e}` : p.direct(e);
  }

  let db = null;
  const sb = window.SUPABASE_CONFIG || {};
  if (sb.url && sb.key && window.supabase) db = window.supabase.createClient(sb.url, sb.key, { auth: { persistSession: false } });

  function track(platform, query) {
    if (!db) return;
    db.from('shop_clicks').insert({ platform, query: query.slice(0, 60) }).then(({ error }) => error && console.warn(error));
  }

  // 링크 클릭 기록 (어디서든 data-shop 속성이 있는 링크)
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[data-shop]');
    if (a) track(a.dataset.shop, a.dataset.q || '');
  });

  function buttons(q, cls = '') {
    return `<div class="social shop ${cls}" title="'${q}' 검색">${PLATFORMS.map((p) =>
      `<a class="sbtn ${p.key}" data-shop="${p.key}" data-q="${q}" href="${href(p, q)}" target="_blank" rel="noopener sponsored"><span class="sico">${p.ico}</span>${p.name}${arrow}</a>`).join('')}</div>`;
  }

  // 체크리스트 아이템 칩 → 쇼핑 팝업
  const pop = document.createElement('div');
  pop.className = 'shop-pop';
  pop.hidden = true;
  document.body.appendChild(pop);

  function openPop(chip) {
    const g = chip.closest('[data-g]')?.dataset.g === 'women' ? '여자' : '남자';
    const item = chip.textContent.replace(/^[^\p{L}\p{N}]+/u, '').trim();
    const q = `${g} ${item}`;
    pop.innerHTML = `<p class="shop-pop-q">🛒 ‘${q}’ 찾아보기</p>${buttons(q)}`;
    pop.hidden = false;
    const r = chip.getBoundingClientRect();
    const w = Math.min(340, window.innerWidth - 24);
    pop.style.width = w + 'px';
    pop.style.left = Math.max(12, Math.min(window.innerWidth - w - 12, r.left + window.scrollX)) + 'px';
    pop.style.top = r.bottom + window.scrollY + 8 + 'px';
  }
  document.addEventListener('click', (e) => {
    const chip = e.target.closest('.items .chip');
    if (chip) return openPop(chip);
    if (!e.target.closest('.shop-pop')) pop.hidden = true;
  });
  window.addEventListener('resize', () => (pop.hidden = true));

  window.Shop = {
    buttons,
    disclosure: '쇼핑 링크는 제휴 링크로, 구매 시 일정 수수료를 받을 수 있어요',
  };
})();
