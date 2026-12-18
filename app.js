/* =========================================================
 * 오늘 뭐 입지? — 실시간 날씨 기반 남녀 코디 추천
 * 날씨: Open-Meteo (API 키 불필요)
 * ========================================================= */

const DEFAULT_LOC = { lat: 37.5665, lon: 126.978, name: '서울' };
const REFRESH_MS = 10 * 60 * 1000;
const $ = (id) => document.getElementById(id);

const state = {
  loc: null,
  data: null,
  selectedDay: null, // null = 지금, 숫자 = daily index
  // 체질: -2(추위 매우 많이) ~ +2(더위 매우 많이), 옷차림 단계를 그만큼 이동
  sens: (() => { const v = Number(localStorage.getItem('sens') || 0); return Math.abs(v) > 2 ? Math.sign(v) : v; })(),
  gender: localStorage.getItem('gender') || 'men',
  fetchedAt: 0,
};

/* ---------- WMO 날씨 코드 ---------- */
function weatherInfo(code, isDay = 1) {
  const sun = isDay ? '☀️' : '🌙';
  const few = isDay ? '🌤️' : '🌙';
  const map = {
    0: [sun, '맑음', 'clear'], 1: [few, '대체로 맑음', 'clear'], 2: ['⛅', '구름 조금', 'cloud'],
    3: ['☁️', '흐림', 'cloud'], 45: ['🌫️', '안개', 'cloud'], 48: ['🌫️', '짙은 안개', 'cloud'],
    51: ['🌦️', '약한 이슬비', 'rain'], 53: ['🌦️', '이슬비', 'rain'], 55: ['🌧️', '강한 이슬비', 'rain'],
    56: ['🌧️', '어는 이슬비', 'rain'], 57: ['🌧️', '어는 이슬비', 'rain'],
    61: ['🌦️', '약한 비', 'rain'], 63: ['🌧️', '비', 'rain'], 65: ['🌧️', '강한 비', 'rain'],
    66: ['🌧️', '어는 비', 'rain'], 67: ['🌧️', '강한 어는 비', 'rain'],
    71: ['🌨️', '약한 눈', 'snow'], 73: ['🌨️', '눈', 'snow'], 75: ['❄️', '폭설', 'snow'], 77: ['🌨️', '싸락눈', 'snow'],
    80: ['🌦️', '소나기', 'rain'], 81: ['🌧️', '소나기', 'rain'], 82: ['⛈️', '강한 소나기', 'rain'],
    85: ['🌨️', '눈 소나기', 'snow'], 86: ['❄️', '강한 눈 소나기', 'snow'],
    95: ['⛈️', '뇌우', 'storm'], 96: ['⛈️', '우박 동반 뇌우', 'storm'], 99: ['⛈️', '강한 우박 뇌우', 'storm'],
  };
  const [icon, desc, kind] = map[code] || ['🌡️', '알 수 없음', 'cloud'];
  return { icon, desc, kind };
}

/* ---------- 기온별 코디 데이터 (체감온도 기준) ---------- */
const TIERS = [
  {
    min: 28, label: '28°C 이상 · 무더위', color: '#ef4444',
    men: {
      상의: ['👕 반팔 티셔츠', '🎽 민소매', '👔 린넨 셔츠'],
      하의: ['🩳 반바지', '👖 린넨 팬츠'],
      신발: ['🩴 샌들', '👟 메쉬 스니커즈'],
      소품: ['🧢 캡모자', '🕶️ 선글라스'],
    },
    women: {
      상의: ['🎽 민소매', '👚 크롭 반팔', '👗 린넨 원피스'],
      하의: ['🩳 숏팬츠', '👗 미니/플리츠 스커트'],
      신발: ['👡 샌들', '🩴 슬리퍼'],
      소품: ['👒 버킷햇', '🕶️ 선글라스', '🧴 선크림'],
    },
    look: { men: '핑크 반팔 셔츠 + 화이트 쇼츠 + 스니커즈', women: '화이트 린넨 원피스 + 와이드 햇 + 라탄백' },
    trend: { men: ['#컬러셔츠', '#화이트쇼츠', '#서머룩'], women: ['#올화이트', '#린넨', '#라탄백'] },
    search: { men: '한여름 남자 코디', women: '한여름 여자 코디', tag: '여름코디' },
  },
  {
    min: 23, label: '23~27°C · 더움', color: '#f97316',
    men: {
      상의: ['👕 반팔 티셔츠', '👔 얇은 셔츠', '👕 피케(카라) 티'],
      하의: ['🩳 반바지', '👖 면바지', '👖 슬랙스'],
      신발: ['👟 스니커즈', '🥿 로퍼'],
    },
    women: {
      상의: ['👚 반팔 티셔츠', '👚 얇은 블라우스', '👗 셔츠 원피스'],
      하의: ['🩳 반바지', '👖 와이드 면바지', '👗 미디 스커트'],
      신발: ['👟 스니커즈', '🥿 플랫슈즈', '👡 뮬'],
    },
    look: { men: '화이트 셔츠 + 브라운 치노 팬츠', women: '크로셰 니트 + 화이트 플레어 스커트' },
    trend: { men: ['#뉴트럴톤', '#치노팬츠', '#미니멀'], women: ['#크로셰', '#스커트룩', '#올화이트'] },
    search: { men: '초여름 남자 코디', women: '초여름 여자 코디', tag: '여름코디' },
  },
  {
    min: 20, label: '20~22°C · 선선', color: '#eab308',
    men: {
      상의: ['👕 얇은 긴팔티', '👔 옥스포드 셔츠'],
      하의: ['👖 면바지', '👖 슬랙스', '👖 청바지'],
      아우터: ['🧥 얇은 가디건(선택)'],
      신발: ['👟 스니커즈', '🥿 로퍼'],
    },
    women: {
      상의: ['👚 블라우스', '👕 긴팔 티셔츠'],
      하의: ['👖 슬랙스', '👗 롱스커트', '👖 청바지'],
      아우터: ['🧶 얇은 가디건'],
      신발: ['🥿 플랫슈즈', '👟 스니커즈'],
    },
    look: { men: '옥스포드 셔츠 + 베이지 치노 + 가죽 벨트', women: '스트라이프 니트 가디건 + 버킷햇' },
    trend: { men: ['#옥스포드셔츠', '#베이지팬츠', '#프레피'], women: ['#가디건', '#파스텔', '#봄코디'] },
    search: { men: '봄 남자 셔츠 코디', women: '봄 여자 가디건 코디', tag: '봄코디' },
  },
  {
    min: 17, label: '17~19°C · 쌀쌀', color: '#84cc16',
    men: {
      상의: ['👕 맨투맨', '🧥 후드티', '🧶 얇은 니트'],
      하의: ['👖 청바지', '👖 면바지'],
      아우터: ['🧥 바람막이', '🧶 가디건'],
      신발: ['👟 스니커즈'],
    },
    women: {
      상의: ['🧶 얇은 니트', '👕 맨투맨', '👗 긴팔 원피스'],
      하의: ['👖 청바지', '👖 슬랙스'],
      아우터: ['🧶 가디건', '🧥 바람막이'],
      신발: ['👟 스니커즈', '🥿 로퍼'],
    },
    look: { men: '컬러블록 스웨터 + 블루 데님 + 스니커즈', women: '카키 니트 + 와이드 데님 + 페도라' },
    trend: { men: ['#스웨터', '#데님', '#캐주얼'], women: ['#와이드데님', '#니트', '#그래놀라코어'] },
    search: { men: '가을 남자 니트 코디', women: '가을 여자 니트 코디', tag: '가을코디' },
  },
  {
    min: 12, label: '12~16°C · 서늘', color: '#22c55e',
    men: {
      상의: ['🧶 니트', '👔 셔츠 + 니트 레이어드'],
      하의: ['👖 청바지', '👖 면바지'],
      아우터: ['🧥 얇은 발마칸 코트', '🧥 레더 자켓', '🧥 블루종'],
      신발: ['👟 스니커즈', '👞 첼시부츠'],
    },
    women: {
      상의: ['🧶 니트', '👚 셔츠 + 니트 베스트'],
      하의: ['👖 청바지', '🧦 스타킹 + 스커트'],
      아우터: ['🧥 트렌치코트', '🧥 발마칸 코트', '🧥 자켓'],
      신발: ['🥿 로퍼', '👢 앵클부츠'],
    },
    look: { men: '레더 자켓 + 화이트 후디 + 베이지 팬츠 + 부츠', women: '카멜 트렌치코트 + 화이트 팬츠 + 앵클부츠' },
    trend: { men: ['#레더자켓', '#후디레이어드', '#부츠'], women: ['#트렌치코트', '#뉴트럴톤', '#앵클부츠'] },
    search: { men: '가을 남자 자켓 코디', women: '가을 여자 트렌치코트 코디', tag: '가을코디' },
  },
  {
    min: 9, label: '9~11°C · 추움', color: '#06b6d4',
    men: {
      상의: ['🧶 니트', '👕 기모 맨투맨'],
      하의: ['👖 청바지', '👖 기모 바지'],
      아우터: ['🧥 발마칸 코트', '🧥 하이넥 코트', '🧥 트렌치코트'],
      신발: ['👟 스니커즈', '👞 워커'],
    },
    women: {
      상의: ['🧶 니트', '👕 기모 맨투맨'],
      하의: ['👖 청바지', '🦵 레깅스 + 스커트'],
      아우터: ['🧥 발마칸 코트', '🧥 하이넥 코트', '🧥 가죽자켓'],
      신발: ['👢 앵클부츠', '🥿 로퍼'],
    },
    look: { men: '차콜 트렌치코트 + 선글라스', women: '블랙 레더자켓 + 레드 니트' },
    trend: { men: ['#트렌치코트', '#모노톤', '#클래식'], women: ['#레드니트', '#레더자켓', '#FW26'] },
    search: { men: '늦가을 남자 코디', women: '늦가을 여자 코디', tag: '가을코디' },
  },
  {
    min: 5, label: '5~8°C · 많이 추움', color: '#3b82f6',
    men: {
      상의: ['🧶 두꺼운 니트', '🔥 히트텍(내복)'],
      하의: ['👖 기모 청바지', '👖 울 슬랙스'],
      아우터: ['🧥 하이넥 울코트', '🧥 발마칸 울코트', '🧥 숏패딩'],
      신발: ['👞 워커', '👟 스니커즈'],
      소품: ['🧣 머플러'],
    },
    women: {
      상의: ['🧶 두꺼운 니트', '🔥 히트텍'],
      하의: ['🧦 기모 스타킹', '👖 기모 청바지'],
      아우터: ['🧥 하이넥 울코트', '🧥 발마칸 울코트', '🧥 무스탕'],
      신발: ['👢 앵클부츠', '👢 롱부츠'],
      소품: ['🧣 머플러'],
    },
    look: { men: '블랙 롱 오버코트 + 블랙 팬츠', women: '카멜 롱코트 + 니하이 부츠' },
    trend: { men: ['#포엣코어', '#롱코트', '#올블랙'], women: ['#카멜코트', '#니하이부츠', '#클래식'] },
    search: { men: '겨울 남자 코트 코디', women: '겨울 여자 코트 코디', tag: '겨울코디' },
  },
  {
    min: -100, label: '4°C 이하 · 한겨울', color: '#6366f1',
    men: {
      상의: ['🔥 히트텍', '🧶 기모 후드/니트'],
      하의: ['👖 기모 바지', '🔥 내복'],
      아우터: ['🧥 롱패딩', '🧥 두꺼운 패딩'],
      신발: ['🥾 방한부츠', '👟 기모 운동화'],
      소품: ['🧣 목도리', '🧤 장갑', '🧢 비니'],
    },
    women: {
      상의: ['🔥 히트텍', '🧶 두꺼운 니트'],
      하의: ['🦵 기모 레깅스', '👖 기모 바지'],
      아우터: ['🧥 롱패딩', '🧥 덕다운 코트'],
      신발: ['🥾 어그/방한부츠'],
      소품: ['🧣 목도리', '🧤 장갑', '🎧 귀마개'],
    },
    look: { men: '블랙 패딩 + 크로스백', women: '화이트 롱패딩 + 니트 비니' },
    trend: { men: ['#패딩', '#올블랙', '#방한'], women: ['#화이트패딩', '#비니', '#스노우룩'] },
    search: { men: '한겨울 남자 패딩 코디', women: '한겨울 여자 패딩 코디', tag: '겨울코디' },
  },
];
// 코디 사진 출처: Pexels (무료 사용 가능 라이선스) — 키: t{단계}-{성별}
const PHOTOS = {"t0-men": 30752840, "t0-women": 33616980, "t1-men": 13578644, "t1-women": 22670642, "t2-men": 14359166, "t2-women": 14170582, "t3-men": 5199444, "t3-women": 28994759, "t4-men": 3852246, "t4-women": 14330842, "t5-men": 16192895, "t5-women": 16098114, "t6-men": 40546149, "t6-women": 19169240, "t7-men": 15902988, "t7-women": 10625905};

const CAT_ORDER = ['아우터', '상의', '하의', '신발', '소품'];

function tierFor(t) {
  return TIERS.find((x) => t >= x.min) || TIERS[TIERS.length - 1];
}

/* ---------- 조건에 따른 추가 아이템 & 팁 ---------- */
function extras(c) {
  const add = { men: {}, women: {} };
  const tips = [];
  const push = (cat, item) => {
    for (const g of ['men', 'women']) (add[g][cat] ||= []).push(item);
  };

  if (c.kind === 'rain' || c.kind === 'storm' || c.pop >= 60) {
    push('소품', '☂️ 우산');
    push('신발', '🥾 레인부츠/방수화');
    tips.push(['☔', `비 소식이 있어요${c.pop ? ` (강수확률 ${c.pop}%)` : ''}. 밝은 색 바지·스웨이드 신발은 피하세요.`]);
  } else if (c.pop >= 30) {
    push('소품', '🌂 접이식 우산');
    tips.push(['🌂', `강수확률 ${c.pop}% — 작은 우산을 챙기면 안심이에요.`]);
  }
  if (c.kind === 'snow') {
    push('신발', '🥾 미끄럼 방지 신발');
    tips.push(['❄️', '눈이 와요. 미끄럽지 않은 밑창의 신발과 방수 아우터를 추천해요.']);
  }
  if (c.wind >= 7) {
    push('아우터', '🌬️ 바람막이');
    tips.push(['💨', `바람이 강해요(${c.wind.toFixed(1)}m/s). 체감온도가 더 낮게 느껴질 수 있어요.`]);
  }
  if (c.uv >= 6) {
    push('소품', '🧴 선크림');
    if (c.feels >= 17) push('소품', '🧢 모자');
    tips.push(['🕶️', `자외선 지수 ${c.uv.toFixed(0)} (높음). 선크림·모자·선글라스를 챙기세요.`]);
  }
  if (c.range >= 10) {
    if (c.feels >= 12) push('아우터', '🧥 걸칠 겉옷');
    tips.push(['🌡️', `일교차가 ${c.range.toFixed(0)}°C로 커요. 벗고 입기 쉬운 레이어드를 추천해요.`]);
  }
  if (c.feels >= 25 && c.humid >= 70) {
    tips.push(['💧', '습도가 높아요. 린넨·면 등 통기성 좋은 소재를 고르세요.']);
  }
  if (c.feels <= 0) {
    tips.push(['🧤', '영하권이에요! 목·손·귀를 따뜻하게 하는 소품이 체감온도를 크게 올려줘요.']);
  }
  if (c.feels > 0 && c.feels <= 5 && state.sens <= 0) {
    tips.push(['🧣', '꽤 추워요. 이너에 히트텍을 입고 머플러를 두르면 훨씬 따뜻해요.']);
  }
  if (c.feels >= 31) {
    tips.push(['🥤', '폭염 수준이에요. 밝은 색 옷을 입고 수분을 자주 보충하세요.']);
  }
  if (!tips.length && c.feels >= 10 && c.feels < 27) tips.push(['😊', '외출하기 좋은 날씨예요. 기본 코디로 충분해요!', 'info']);
  return { add, tips };
}

/* ---------- 인스타그램·핀터레스트 실시간 코디 링크 ---------- */
const SEASON = ['여름', '여름', '봄', '가을', '가을', '늦가을', '겨울', '겨울'];
function socialLinks(tier, g, cond) {
  const who = g === 'men' ? '남자' : '여자';
  const season = SEASON[TIERS.indexOf(tier)];
  let q = `${who} ${season}코디`;                       // 예: "남자 겨울코디"
  if (cond.kind === 'rain' || cond.kind === 'storm' || cond.pop >= 60) q = `${who} 비오는날 코디`;
  else if (cond.kind === 'snow') q = `${who} 눈오는날 코디`;
  const e = encodeURIComponent(q);
  const tag = encodeURIComponent(`${who}${season}코디`);
  const arrow = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M9 7h8v8"/></svg>';
  return `<div class="social" title="'${q}' 검색">
      <a class="sbtn pin" href="https://www.pinterest.co.kr/search/pins/?q=${e}" target="_blank" rel="noopener"><span class="sico">P</span>핀터레스트${arrow}</a>
      <a class="sbtn mss" href="https://www.musinsa.com/search/snap?keyword=${e}" target="_blank" rel="noopener"><span class="sico">M</span>무신사 스냅${arrow}</a>
      <a class="sbtn ins" href="https://www.instagram.com/explore/tags/${tag}/" target="_blank" rel="noopener"><span class="sico">◎</span>인스타그램${arrow}</a>
    </div>
    <p class="social-q">‘${q}’ 실시간 코디 보기</p>`;
}

/* ---------- 룩북 갤러리 (단계·성별마다 여러 장) ---------- */
const gallery = { men: { key: '', i: 0, list: [] }, women: { key: '', i: 0, list: [] } };

function lookPhotos(idx, g, tier) {
  const list = (window.LOOKBOOK || {})[`t${idx}-${g}`];
  if (list && list.length) {
    return list.map((p, k) => ({ src: p.src || `img/t${idx}-${g}-${k + 1}.jpg`, id: p.id, name: p.name, tags: p.tags || tier.trend[g] }));
  }
  return [{ src: `img/t${idx}-${g}.jpg`, id: PHOTOS[`t${idx}-${g}`], name: tier.look[g], tags: tier.trend[g] }];
}

function galleryHTML(g) {
  const { list, i } = gallery[g];
  const p = list[i];
  const many = list.length > 1;
  return `
    <figure class="look-photo" data-empty="${g === 'men' ? '🧥' : '👜'}">
      <img src="${p.src}" alt="${p.name}" onerror="this.parentNode.classList.add('noimg');this.remove()">
      ${p.id ? `<a class="ai-badge" href="https://www.pexels.com/photo/${p.id}/" target="_blank" rel="noopener">PHOTO · PEXELS</a>` : ''}
      ${many ? `<span class="counter">${i + 1} / ${list.length}</span>
        <button class="gnav prev" data-nav="-1" aria-label="이전 사진"><svg viewBox="0 0 24 24"><path d="m15 18-6-6 6-6"/></svg></button>
        <button class="gnav next" data-nav="1" aria-label="다음 사진"><svg viewBox="0 0 24 24"><path d="m9 18 6-6-6-6"/></svg></button>` : ''}
      <figcaption class="look-cap">
        <span class="look-g">${g === 'men' ? 'MEN' : 'WOMEN'}</span>
        <p class="look-name">${p.name}</p>
        <div class="tags">${p.tags.map((t) => `<span>${t}</span>`).join('')}</div>
      </figcaption>
    </figure>
    ${many ? `<div class="thumbs">${list.map((q, k) =>
      `<button class="thumb ${k === i ? 'on' : ''}" data-k="${k}" aria-label="${k + 1}번 사진"><img src="${q.src}" alt="" loading="lazy"></button>`).join('')}</div>` : ''}
    ${shopLinks(g, p)}`;
}

/* ---------- 지금 보는 코디 바로 쇼핑 (에이블리·29CM·쿠팡) ---------- */
function shopLinks(g, p) {
  const who = g === 'men' ? '남자' : '여자';
  const item = (p.tags && p.tags[0] ? p.tags[0] : p.name).replace(/^#/, '');
  const q = `${who} ${item}`;
  const e = encodeURIComponent(q);
  const arrow = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M9 7h8v8"/></svg>';
  return `<div class="social shop" title="'${q}' 검색">
      <a class="sbtn abl" href="https://m.a-bly.com/search?keyword=${e}" target="_blank" rel="noopener"><span class="sico">a</span>에이블리${arrow}</a>
      <a class="sbtn c29" href="https://www.29cm.co.kr/store/search?keyword=${e}" target="_blank" rel="noopener"><span class="sico">29</span>29CM${arrow}</a>
      <a class="sbtn cpg" href="https://www.coupang.com/np/search?q=${e}" target="_blank" rel="noopener"><span class="sico">C</span>쿠팡${arrow}</a>
    </div>
    <p class="social-q">‘${q}’ 바로 쇼핑하기</p>`;
}

function showPhoto(g, k) {
  const G = gallery[g];
  if (!G.list.length) return;
  G.i = (k + G.list.length) % G.list.length;
  const box = $(g + 'Look').querySelector('.gallery');
  if (box) box.innerHTML = galleryHTML(g);
}

/* ---------- 렌더 ---------- */
function renderItems(el, base, add) {
  el.innerHTML = CAT_ORDER.filter((cat) => base[cat] || add[cat])
    .map((cat) => {
      const baseChips = (base[cat] || []).map((i) => `<span class="chip">${i}</span>`);
      const extraChips = (add[cat] || [])
        .filter((i) => !(base[cat] || []).includes(i))
        .map((i) => `<span class="chip extra" title="날씨 조건 추가 아이템">${i}</span>`);
      return `<div class="item-row"><div class="cat">${cat}</div><div class="chips">${[...baseChips, ...extraChips].join('')}</div></div>`;
    })
    .join('');
}

function renderOutfit() {
  const d = state.data;
  if (!d) return;
  const i = state.selectedDay;
  let cond, title;

  if (i == null) {
    const cur = d.current;
    const wi = weatherInfo(cur.weather_code, cur.is_day);
    cond = {
      feels: cur.apparent_temperature,
      kind: wi.kind,
      pop: nextHoursPop(d, 12),
      wind: cur.wind_speed_10m,
      uv: d.daily.uv_index_max[0] ?? 0,
      range: d.daily.temperature_2m_max[0] - d.daily.temperature_2m_min[0],
      humid: cur.relative_humidity_2m,
    };
    title = '지금 추천 코디';
  } else {
    const dd = d.daily;
    const wi = weatherInfo(dd.weather_code[i]);
    // 낮 활동 기준: 최고 체감에 더 가중치
    const feels = dd.apparent_temperature_max[i] * 0.6 + dd.apparent_temperature_min[i] * 0.4;
    cond = {
      feels, kind: wi.kind,
      pop: dd.precipitation_probability_max[i] ?? 0,
      wind: dd.wind_speed_10m_max[i] ?? 0,
      uv: dd.uv_index_max[i] ?? 0,
      range: dd.temperature_2m_max[i] - dd.temperature_2m_min[i],
      humid: 50,
    };
    title = `${dayLabel(dd.time[i], i)} 추천 코디`;
  }

  // 실제 체감온도 단계에서 체질만큼 단계를 옮김 (더위 → 가볍게, 추위 → 두껍게)
  const baseTier = tierFor(cond.feels);
  const baseIdx = TIERS.indexOf(baseTier);
  const tier = TIERS[Math.min(TIERS.length - 1, Math.max(0, baseIdx - state.sens))];
  const shifted = tier !== baseTier;
  const { add, tips } = extras(cond);
  // 추위를 많이 타면 쌀쌀한 날 방한 소품 추가
  if (state.sens < 0 && cond.feels <= 10) {
    for (const g of ['men', 'women']) {
      (add[g].소품 ||= []).push('🔥 핫팩', '🧦 두꺼운 양말');
      if (state.sens <= -2) (add[g].상의 ||= []).push('🔥 기모 이너');
    }
  }

  $('outfitTitle').textContent = title;
  const badge = $('levelBadge');
  badge.textContent = `체감 ${Math.round(cond.feels)}°C → ${tier.label}${shifted ? ' · 체질 반영' : ''}`;
  badge.style.setProperty('--c', tier.color);
  document.documentElement.style.setProperty('--tier', tier.color);

  renderItems($('menItems'), tier.men, add.men);
  renderItems($('womenItems'), tier.women, add.women);
  const idx = TIERS.indexOf(tier);
  for (const g of ['men', 'women']) {
    const lookEl = $(g + 'Look');
    // 추운 날(체감 11°C 이하) 더위 많이 타는 체질이면 전용 사진 사용
    const hotList = state.sens > 0 && baseIdx >= 5 && (window.LOOKBOOK_HOT || {})[g];
    const key = hotList ? `hot-${g}` : `t${idx}-${g}`;
    if (gallery[g].key !== key) gallery[g] = { key, i: 0, list: hotList || lookPhotos(idx, g, tier) };
    lookEl.innerHTML = `
      <div class="gallery">${galleryHTML(g)}</div>
      ${socialLinks(tier, g, cond)}
      <div class="vote" data-g="${g}"></div>`;
  }
  if (window.Votes) window.Votes.show(idx);
  if (window.Food) window.Food.show(cond);

  if (state.sens) {
    const steps = Math.abs(TIERS.indexOf(tier) - baseIdx);
    const base = baseTier.label.split(' · ')[0];
    tips.unshift([state.sens < 0 ? '🥶' : '🥵',
      steps
        ? `${state.sens < 0 ? '추위를 많이 타서' : '더위를 많이 타서'} 원래 단계(${base})보다 ${steps}단계 ${state.sens < 0 ? '두껍게' : '가볍게'} 추천했어요.`
        : state.sens < 0
          ? '이미 가장 따뜻한 단계라 핫팩·두꺼운 양말 같은 방한 소품을 더했어요.'
          : '이미 가장 가벼운 단계라 그대로 추천했어요.', 'info']);
  }
  $('tips').innerHTML = tips
    .map(([e, t, cls]) => `<div class="tip ${cls || ''}"><span class="e">${e}</span><p>${t}</p></div>`)
    .join('');

  $('guide').innerHTML = TIERS.map((t) => {
    const items = [...(t.men.아우터 || []), ...t.men.상의, ...t.women.상의]
      .map((s) => s.replace(/^\S+\s/, ''))
      .filter((v, k, a) => a.indexOf(v) === k)
      .slice(0, 5)
      .join(', ');
    const [range, name] = t.label.split(' · ');
    return `<li class="${t === tier ? 'cur' : ''}" style="--c:${t.color}"><span class="g-dot"></span>
      <b>${range}</b><em>${name}</em><span class="g-items">${items}</span></li>`;
  }).join('');

  document.querySelectorAll('.daily li').forEach((li) => {
    li.classList.toggle('active', Number(li.dataset.i) === i);
  });
}

function nextHoursPop(d, n) {
  const idx = currentHourIndex(d);
  const arr = d.hourly.precipitation_probability.slice(idx, idx + n).filter((v) => v != null);
  return arr.length ? Math.max(...arr) : 0;
}

function currentHourIndex(d) {
  const now = d.current.time.slice(0, 13); // "YYYY-MM-DDTHH"
  const idx = d.hourly.time.findIndex((t) => t.slice(0, 13) === now);
  return idx < 0 ? 0 : idx;
}

function dayLabel(iso, i) {
  if (i === 0) return '오늘';
  if (i === 1) return '내일';
  const dt = new Date(iso + 'T00:00');
  return `${dt.getMonth() + 1}/${dt.getDate()}(${'일월화수목금토'[dt.getDay()]})`;
}

function renderWeather() {
  const d = state.data;
  const cur = d.current;
  const wi = weatherInfo(cur.weather_code, cur.is_day);

  document.body.className = 'theme-' + (!cur.is_day && (wi.kind === 'clear' || wi.kind === 'cloud') ? 'night' : wi.kind);

  $('place').textContent = state.loc.name;
  $('today').textContent = new Date().toLocaleDateString('ko-KR', { month: 'long', day: 'numeric', weekday: 'short' });
  $('updated').textContent = `${new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' })} 업데이트`;
  $('nowIcon').textContent = wi.icon;
  $('nowTemp').textContent = Math.round(cur.temperature_2m);
  $('nowDesc').textContent = wi.desc;
  $('feels').textContent = Math.round(cur.apparent_temperature) + '°C';
  $('hilo').textContent = `${Math.round(d.daily.temperature_2m_max[0])}° / ${Math.round(d.daily.temperature_2m_min[0])}°`;
  $('humid').textContent = cur.relative_humidity_2m + '%';
  $('wind').textContent = cur.wind_speed_10m.toFixed(1) + 'm/s';
  $('pop').textContent = (d.daily.precipitation_probability_max[0] ?? 0) + '%';
  const uv = d.daily.uv_index_max[0] ?? 0;
  $('uv').textContent = `${uv.toFixed(0)} ${uv >= 8 ? '매우높음' : uv >= 6 ? '높음' : uv >= 3 ? '보통' : '낮음'}`;

  // 시간별 (24시간)
  const start = currentHourIndex(d);
  const h = d.hourly;
  let html = '';
  for (let k = start; k < Math.min(start + 24, h.time.length); k++) {
    const hr = Number(h.time[k].slice(11, 13));
    const isDay = h.is_day ? h.is_day[k] : hr >= 6 && hr < 19;
    const w = weatherInfo(h.weather_code[k], isDay);
    const p = h.precipitation_probability[k];
    html += `<div class="hour"><div class="t">${k === start ? '지금' : hr + '시'}</div><div class="i">${w.icon}</div>
      <div class="v">${Math.round(h.temperature_2m[k])}°</div><div class="p">${p >= 20 ? '💧' + p + '%' : ''}</div></div>`;
  }
  $('hourly').innerHTML = html;

  // 주간
  const dd = d.daily;
  const lo = Math.min(...dd.temperature_2m_min), hi = Math.max(...dd.temperature_2m_max);
  const span = hi - lo || 1;
  $('daily').innerHTML = dd.time.map((t, i) => {
    const w = weatherInfo(dd.weather_code[i]);
    const l = ((dd.temperature_2m_min[i] - lo) / span) * 100;
    const r = ((dd.temperature_2m_max[i] - lo) / span) * 100;
    const p = dd.precipitation_probability_max[i] ?? 0;
    return `<li data-i="${i}"><span class="d">${dayLabel(t, i)}</span><span class="i">${w.icon}</span>
      <span class="p">${p >= 20 ? '💧' + p + '%' : ''}</span>
      <span class="range"><span class="lo">${Math.round(dd.temperature_2m_min[i])}°</span>
      <span class="bar"><i style="left:${l}%;right:${100 - r}%"></i></span>
      <span class="hi">${Math.round(dd.temperature_2m_max[i])}°</span></span></li>`;
  }).join('');
  document.querySelectorAll('.daily li').forEach((li) =>
    li.addEventListener('click', () => {
      const i = Number(li.dataset.i);
      state.selectedDay = state.selectedDay === i ? null : i;
      renderOutfit();
      if (window.innerWidth <= 1000) document.querySelector('.outfit-card').scrollIntoView({ behavior: 'smooth' });
    })
  );
}

/* ---------- 데이터 ---------- */
async function fetchWeather() {
  const { lat, lon } = state.loc;
  const url = 'https://api.open-meteo.com/v1/forecast?' + new URLSearchParams({
    latitude: lat, longitude: lon, timezone: 'auto', forecast_days: 7, wind_speed_unit: 'ms',
    current: 'temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,is_day',
    hourly: 'temperature_2m,weather_code,precipitation_probability,is_day',
    daily: 'weather_code,temperature_2m_max,temperature_2m_min,apparent_temperature_max,apparent_temperature_min,precipitation_probability_max,uv_index_max,wind_speed_10m_max',
  });
  const btn = $('refreshBtn');
  btn.classList.add('spin');
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    state.data = await res.json();
    state.fetchedAt = Date.now();
    renderWeather();
    renderOutfit();
  } catch (e) {
    console.error(e);
    toast('날씨 정보를 불러오지 못했어요. 인터넷 연결을 확인해 주세요.');
  } finally {
    setTimeout(() => btn.classList.remove('spin'), 400);
  }
}

async function reverseGeocode(lat, lon) {
  try {
    const res = await fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=ko`);
    const j = await res.json();
    return [j.city || j.principalSubdivision, j.locality].filter((v, i, a) => v && a.indexOf(v) === i).join(' ') || '현재 위치';
  } catch {
    return '현재 위치';
  }
}

function setLocation(loc, save = true) {
  state.loc = loc;
  state.selectedDay = null;
  if (save) localStorage.setItem('loc', JSON.stringify(loc));
  fetchWeather();
}

function useGeolocation(silent = false) {
  if (!navigator.geolocation) {
    if (!silent) toast('이 브라우저는 위치 기능을 지원하지 않아요.');
    return Promise.resolve(false);
  }
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude: lat, longitude: lon } = pos.coords;
        setLocation({ lat, lon, name: await reverseGeocode(lat, lon) });
        resolve(true);
      },
      () => {
        if (!silent) toast('위치 권한이 거부되었어요. 도시를 검색해 주세요.');
        resolve(false);
      },
      { timeout: 8000, maximumAge: 5 * 60 * 1000 }
    );
  });
}

/* ---------- 검색 ---------- */
let searchTimer, results = [], selIdx = -1;
async function search(q) {
  if (!q.trim()) return hideResults();
  try {
    const res = await fetch('https://geocoding-api.open-meteo.com/v1/search?' +
      new URLSearchParams({ name: q.trim(), count: 6, language: 'ko', format: 'json' }));
    const j = await res.json();
    results = j.results || [];
  } catch {
    results = [];
  }
  const ul = $('searchResults');
  ul.innerHTML = results.length
    ? results.map((r, i) => `<li data-i="${i}">${r.name}<small>${[r.admin1, r.country].filter(Boolean).join(', ')}</small></li>`).join('')
    : '<li>검색 결과가 없어요</li>';
  ul.hidden = false;
  selIdx = -1;
  ul.querySelectorAll('li[data-i]').forEach((li) => li.addEventListener('mousedown', () => pick(Number(li.dataset.i))));
}
function pick(i) {
  const r = results[i];
  if (!r) return;
  setLocation({ lat: r.latitude, lon: r.longitude, name: [r.admin1 !== r.name ? r.admin1 : '', r.name].filter(Boolean).join(' ') });
  $('searchInput').value = '';
  $('searchInput').blur();
  hideResults();
}
function hideResults() { $('searchResults').hidden = true; }

/* ---------- 기타 ---------- */
let toastTimer;
function toast(msg) {
  const t = $('toast');
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (t.hidden = true), 3000);
}

function setGender(g) {
  state.gender = g;
  localStorage.setItem('gender', g);
  $('outfitGrid').dataset.active = g;
  document.body.dataset.gender = g;
  document.querySelectorAll('.gender-tabs .tab').forEach((b) => b.classList.toggle('active', b.dataset.g === g));
}

function init() {
  for (const g of ['men', 'women']) {
    const el = $(g + 'Look');
    el.addEventListener('click', (e) => {
      const nav = e.target.closest('[data-nav]');
      const th = e.target.closest('[data-k]');
      if (nav) showPhoto(g, gallery[g].i + Number(nav.dataset.nav));
      else if (th) showPhoto(g, Number(th.dataset.k));
    });
    let x0 = null;
    el.addEventListener('touchstart', (e) => { if (e.target.closest('.look-photo')) x0 = e.touches[0].clientX; }, { passive: true });
    el.addEventListener('touchend', (e) => {
      if (x0 == null) return;
      const dx = e.changedTouches[0].clientX - x0; x0 = null;
      if (Math.abs(dx) > 40) showPhoto(g, gallery[g].i + (dx < 0 ? 1 : -1));
    });
  }
  setGender(state.gender);
  $('sensSel').value = String(state.sens);
  $('sensSel').addEventListener('change', (e) => {
    state.sens = Number(e.target.value);
    localStorage.setItem('sens', state.sens);
    renderOutfit();
  });
  document.querySelectorAll('.gender-tabs .tab').forEach((b) => b.addEventListener('click', () => setGender(b.dataset.g)));

  $('refreshBtn').addEventListener('click', fetchWeather);
  $('locBtn').addEventListener('click', () => useGeolocation(false));

  const input = $('searchInput');
  input.addEventListener('input', () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => search(input.value), 300);
  });
  input.addEventListener('keydown', (e) => {
    const lis = [...$('searchResults').querySelectorAll('li[data-i]')];
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!lis.length) return;
      selIdx = (selIdx + (e.key === 'ArrowDown' ? 1 : -1) + lis.length) % lis.length;
      lis.forEach((li, k) => li.classList.toggle('sel', k === selIdx));
    } else if (e.key === 'Escape') hideResults();
  });
  input.addEventListener('blur', () => setTimeout(hideResults, 150));
  $('searchForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (selIdx < 0) {
      clearTimeout(searchTimer);
      await search(input.value);
      selIdx = 0;
    }
    pick(selIdx);
  });

  // 시작 위치: 저장된 위치 → 즉시 표시, 이후 GPS 시도
  const saved = JSON.parse(localStorage.getItem('loc') || 'null');
  setLocation(saved || DEFAULT_LOC, false);
  if (!saved) useGeolocation(true);

  setInterval(fetchWeather, REFRESH_MS);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && state.data && Date.now() - state.fetchedAt > REFRESH_MS) fetchWeather();
  });
}
init();
