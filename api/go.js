/* =========================================================
 * 쇼핑 제휴 링크 리다이렉트 (Vercel Serverless Function)
 *   /api/go?p=coupang&q=남자%20발마칸코트
 * - 쿠팡: Vercel 환경변수 COUPANG_ACCESS_KEY / COUPANG_SECRET_KEY 가 있으면
 *         쿠팡 파트너스 딥링크(수수료 추적 링크)로 변환해 이동
 * - 에이블리·29CM: 제휴 승인 후 받은 추적 파라미터를
 *         ABLY_AFFILIATE_PARAM / C29_AFFILIATE_PARAM 환경변수에 넣으면 자동으로 붙음
 * - 키가 없으면 일반 검색 페이지로 이동 (사이트는 항상 정상 동작)
 * ========================================================= */
const crypto = require('crypto');

const SEARCH = {
  ably: (q) => `https://m.a-bly.com/search?keyword=${q}`,
  c29: (q) => `https://www.29cm.co.kr/store/search?keyword=${q}`,
  coupang: (q) => `https://www.coupang.com/np/search?q=${q}`,
};
const PARAM_ENV = { ably: 'ABLY_AFFILIATE_PARAM', c29: 'C29_AFFILIATE_PARAM' };

async function coupangDeeplink(url) {
  const ak = process.env.COUPANG_ACCESS_KEY;
  const sk = process.env.COUPANG_SECRET_KEY;
  if (!ak || !sk) return null;
  const path = '/v2/providers/affiliate_open_api/apis/openapi/v1/deeplink';
  const signedDate = new Date().toISOString().slice(2, 19).replace(/[-:]/g, '') + 'Z'; // yyMMddTHHmmssZ
  const signature = crypto.createHmac('sha256', sk).update(signedDate + 'POST' + path).digest('hex');
  const r = await fetch('https://api-gateway.coupang.com' + path, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `CEA algorithm=HmacSHA256, access-key=${ak}, signed-date=${signedDate}, signature=${signature}`,
    },
    body: JSON.stringify({ coupangUrls: [url] }),
    signal: AbortSignal.timeout(2500),
  });
  const j = await r.json();
  return (j && j.data && j.data[0] && j.data[0].shortenUrl) || null;
}

module.exports = async (req, res) => {
  const p = String(req.query.p || '');
  const q = String(req.query.q || '').trim().slice(0, 60);
  if (!SEARCH[p] || !q) return res.status(400).send('잘못된 요청이에요.');

  let url = SEARCH[p](encodeURIComponent(q));
  try {
    if (p === 'coupang') url = (await coupangDeeplink(url)) || url;
    else if (process.env[PARAM_ENV[p]]) url += '&' + process.env[PARAM_ENV[p]];
  } catch (e) {
    console.error('affiliate link error', e);
  }
  res.setHeader('Cache-Control', 'no-store');
  res.writeHead(302, { Location: url });
  res.end();
};
