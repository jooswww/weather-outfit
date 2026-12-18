// Supabase 연결 정보 (공개용 publishable 키만 넣으세요. service_role/secret 키는 절대 금지!)
window.SUPABASE_CONFIG = {
  url: '',
  key: '',
};

// 쇼핑 제휴 링크: 모든 쇼핑 버튼이 이 주소를 거쳐 수수료 추적 링크로 이동해요.
// 제휴 키(쿠팡 파트너스 등)는 여기가 아니라 Vercel 환경변수에 넣어요.
window.SHOP_CONFIG = {
  redirect: 'https://weather-outfit-five-red.vercel.app/api/go',
};
