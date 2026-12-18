/* =========================================================
 * 날씨 맞춤 음식 뽑기
 * 참고: 인사이트·위키트리·얼루어코리아(겨울 음식), GQ코리아·코메디닷컴(여름 음식) 기사에서
 *       자주 추천된 메뉴를 모아 날씨별로 분류
 * ========================================================= */
(function () {
  const FOODS = {
    cold: {
      title: '추운 날 생각나는 음식', emoji: '🥶',
      list: [
        ['🍲', '설렁탕', '뜨끈한 사골 국물로 몸속까지 데워줘요'],
        ['🥘', '순댓국', '찬바람 불 때 든든한 국밥 한 그릇'],
        ['🍖', '갈비탕', '맑고 진한 국물에 부드러운 갈비'],
        ['🍜', '우동', '김 모락모락, 겨울에 더 생각나는 면'],
        ['🍢', '어묵탕', '포장마차 감성 그대로 따끈한 국물'],
        ['🐟', '붕어빵', '팥·슈크림·초코, 골라 먹는 겨울 간식'],
        ['🥞', '호떡', '갓 구운 바삭하고 달콤한 길거리 간식'],
        ['🥟', '호빵', '호호 불어 먹는 겨울 간식의 대표주자'],
        ['🍠', '군고구마', '드럼통에서 구운 달콤한 겨울 맛'],
        ['🍲', '김치찌개', '김장김치로 끓인 얼큰한 한 냄비'],
        ['🫕', '부대찌개', '여럿이 나눠 먹기 좋은 얼큰한 찌개'],
        ['🍜', '칼국수', '뜨끈한 멸치 육수에 쫄깃한 면'],
        ['🥣', '팥죽', '동지 즈음 먹는 따뜻하고 달큰한 죽'],
        ['🍵', '생강차', '감기 기운 있을 때 몸을 데워주는 차'],
        ['🐟', '북엇국', '시원하고 담백해서 속이 편안해요'],
        ['🥘', '샤브샤브', '따끈한 육수에 채소와 고기를 살짝'],
      ],
    },
    mild: {
      title: '선선한 날 어울리는 음식', emoji: '🍂',
      list: [
        ['🍚', '비빔밥', '제철 나물 듬뿍, 가볍고 든든하게'],
        ['🍛', '카레라이스', '향긋하고 부담 없는 한 접시'],
        ['🍝', '파스타', '산책 후 브런치로 딱 좋아요'],
        ['🍣', '초밥', '선선한 날 깔끔하게 한 끼'],
        ['🥩', '불고기', '달달 짭짤, 누구나 좋아하는 메뉴'],
        ['🍙', '김밥', '피크닉 가기 좋은 날씨엔 김밥'],
        ['🐔', '닭갈비', '여럿이 둘러앉아 볶아 먹는 재미'],
        ['🥗', '포케', '가볍고 건강하게 채우는 한 그릇'],
        ['🍜', '쌀국수', '따뜻하지만 가벼운 국물 요리'],
        ['🍱', '돈가스', '바삭하고 든든한 점심 메뉴'],
      ],
    },
    hot: {
      title: '더운 날 시원한 음식', emoji: '🥵',
      list: [
        ['🍜', '물냉면', '살얼음 동동, 더위가 싹 가셔요'],
        ['🌶️', '비빔냉면', '새콤달콤 매콤하게 입맛 살리기'],
        ['🥜', '콩국수', '고소하고 시원한 여름 별미'],
        ['🍧', '팥빙수', '팥은 부기 완화에도 좋아요'],
        ['🍉', '수박', '수분·칼륨 가득, 천연 이온음료'],
        ['🐔', '삼계탕', '이열치열! 기력 회복 여름 보양식'],
        ['🥣', '녹두죽', '열을 식혀주는 전통 여름 보양식'],
        ['🥒', '오이냉국', '아삭하고 시원하게 수분 보충'],
        ['🍜', '메밀소바', '쯔유에 찍어 먹는 시원한 면'],
        ['🥗', '미역냉국', '입맛 없을 때 새콤하게 한 그릇'],
        ['🥔', '찐감자', '속 편하고 든든한 여름 간식'],
        ['🍨', '그릭요거트', '시원하고 단백질까지 챙겨요'],
      ],
    },
    rain: {
      title: '비 오는 날 당기는 음식', emoji: '🌧️',
      list: [
        ['🥞', '해물파전', '빗소리엔 지글지글 전이 최고'],
        ['🥔', '감자전', '쫀득바삭, 비 오는 날 별미'],
        ['🍜', '칼국수', '눅눅한 날 뜨끈한 국물로'],
        ['🥣', '수제비', '쫄깃한 반죽에 시원한 국물'],
        ['🍜', '짬뽕', '얼큰한 국물로 꿉꿉함 날리기'],
        ['🍲', '김치찌개', '비 오는 날 집밥 생각날 때'],
        ['🍜', '라면', '창밖 빗소리 들으며 끓이는 라면'],
        ['🍗', '치킨', '비 오는 날 배달 1순위'],
      ],
    },
  };

  let cur = { key: '', pick: -1 };
  let spinning = false;

  function category(c) {
    if (c.kind === 'rain' || c.kind === 'storm') return 'rain';
    if (c.feels <= 9) return 'cold';
    if (c.feels >= 23) return 'hot';
    return 'mild';
  }

  function randIdx(n, not) {
    if (n < 2) return 0;
    let i;
    do i = Math.floor(Math.random() * n); while (i === not);
    return i;
  }

  function render(box, key, animate) {
    const cat = FOODS[key];
    const [emo, name, why] = cat.list[cur.pick];
    const q = encodeURIComponent(`${name} 맛집`);
    box.innerHTML = `
      <header class="block-head">
        <p class="eyebrow">Food Pick · 날씨 맞춤 메뉴</p>
        <h2>${cat.emoji} ${cat.title}</h2>
        <p class="block-sub">고민될 땐 뽑기! 버튼을 누를 때마다 새 메뉴가 나와요</p>
      </header>
      <div class="food-body">
        <div class="food-card${animate ? ' pop' : ''}">
          <div class="food-emo">${emo}</div>
          <div class="food-txt">
            <b class="food-name">${name}</b>
            <p class="food-why">${why}</p>
            <a class="food-map" href="https://map.naver.com/p/search/${q}" target="_blank" rel="noopener">근처 ${name} 맛집 찾기 →</a>
          </div>
        </div>
        <button class="food-btn" type="button">🎲 다시 뽑기</button>
      </div>
      <div class="food-chips">${cat.list.map(([e, n], i) => `<span class="${i === cur.pick ? 'on' : ''}">${e} ${n}</span>`).join('')}</div>`;
    box.querySelector('.food-btn').addEventListener('click', () => spin(box, key));
  }

  function spin(box, key) {
    if (spinning) return;
    spinning = true;
    const list = FOODS[key].list;
    const final = randIdx(list.length, cur.pick);
    const card = box.querySelector('.food-card');
    const btn = box.querySelector('.food-btn');
    btn.disabled = true;
    card.classList.add('rolling');
    let t = 0;
    const steps = 14;
    (function tick() {
      const [e, n] = list[t === steps ? final : Math.floor(Math.random() * list.length)];
      card.querySelector('.food-emo').textContent = e;
      card.querySelector('.food-name').textContent = n;
      if (t++ < steps) return setTimeout(tick, 40 + t * 9);
      cur.pick = final;
      spinning = false;
      render(box, key, true);
    })();
  }

  window.Food = {
    show(c) {
      const box = document.getElementById('food');
      if (!box || !c) return;
      const key = category(c);
      if (cur.key !== key) cur = { key, pick: randIdx(FOODS[key].list.length, -1) };
      if (!spinning) render(box, key, false);
    },
  };
})();
