/* =========================================================
 * 코디 좋아요/싫어요 투표 (Supabase)
 * - 로그인 없이 브라우저별 무작위 ID로 하루 1회 투표
 * - 실시간으로 다른 방문자의 투표가 반영됨
 * ========================================================= */
(function () {
  const cfg = window.SUPABASE_CONFIG || {};
  if (!cfg.url || !cfg.key || !window.supabase) {
    window.Votes = { show() {} }; // 설정 전에는 투표 기능 숨김
    return;
  }

  const db = window.supabase.createClient(cfg.url, cfg.key, {
    auth: { persistSession: false },
  });

  const voterId = localStorage.getItem('voterId') || crypto.randomUUID();
  localStorage.setItem('voterId', voterId);

  const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul' }).format(new Date());
  const myKey = (tier, g) => `vote:${today()}:${tier}:${g}`;
  let currentTier = null;
  const timers = {};

  async function count(tier, g, vote) {
    const { count: n, error } = await db
      .from('outfit_votes')
      .select('id', { count: 'exact', head: true })
      .eq('vote_date', today()).eq('tier', tier).eq('gender', g).eq('vote', vote);
    if (error) throw error;
    return n || 0;
  }

  async function refresh(tier, g) {
    const box = document.querySelector(`.vote[data-g="${g}"]`);
    if (!box || tier !== currentTier) return;
    try {
      const [up, down] = await Promise.all([count(tier, g, 1), count(tier, g, -1)]);
      if (tier !== currentTier) return;
      render(box, tier, g, up, down);
    } catch (e) {
      console.error(e);
      box.innerHTML = '<span class="vote-msg">투표 정보를 불러오지 못했어요.</span>';
    }
  }

  function render(box, tier, g, up, down) {
    const mine = Number(localStorage.getItem(myKey(tier, g)) || 0);
    const total = up + down;
    const pct = total ? Math.round((up / total) * 100) : 0;
    box.innerHTML = `
      <div class="vote-head">오늘 이 코디 어때요?</div>
      <div class="vote-btns">
        <button class="vbtn up ${mine === 1 ? 'on' : ''}" data-v="1" ${mine ? 'disabled' : ''}>👍 좋아요 <b>${up}</b></button>
        <button class="vbtn down ${mine === -1 ? 'on' : ''}" data-v="-1" ${mine ? 'disabled' : ''}>👎 별로예요 <b>${down}</b></button>
      </div>
      <div class="vote-bar"><i style="width:${pct}%"></i></div>
      <div class="vote-msg">${total ? `오늘 ${total}명 투표 · 좋아요 ${pct}%` : '첫 번째로 투표해 보세요!'}${mine ? ' · 투표 완료 ✓' : ''}</div>`;
    box.querySelectorAll('.vbtn').forEach((b) =>
      b.addEventListener('click', () => cast(tier, g, Number(b.dataset.v)))
    );
  }

  async function cast(tier, g, vote) {
    const box = document.querySelector(`.vote[data-g="${g}"]`);
    box.querySelectorAll('.vbtn').forEach((b) => (b.disabled = true));
    const { error } = await db.from('outfit_votes').insert({ tier, gender: g, vote, voter_id: voterId });
    if (!error || error.code === '23505') {
      // 23505 = 이미 오늘 투표함
      localStorage.setItem(myKey(tier, g), String(vote));
    } else {
      console.error(error);
      alert('투표에 실패했어요. 잠시 후 다시 시도해 주세요.');
    }
    refresh(tier, g);
  }

  // 다른 방문자의 투표를 실시간 반영
  db.channel('outfit-votes')
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'outfit_votes' }, ({ new: row }) => {
      if (row.tier !== currentTier || row.vote_date !== today()) return;
      clearTimeout(timers[row.gender]);
      timers[row.gender] = setTimeout(() => refresh(row.tier, row.gender), 300);
    })
    .subscribe();

  window.Votes = {
    show(tier) {
      currentTier = tier;
      refresh(tier, 'men');
      refresh(tier, 'women');
    },
  };
})();
