// quality-guide.mjs
// 모델 기반 날씨 데이터 해석 가이드 문구 생성 (순수 함수, DOM/네트워크/저장소 접근 없음)

export function makeQualityGuide({
  source = 'Open-Meteo',
  location = '서울특별시',
  providerTime = '',
  freshness,
} = {}) {
  const isFresh = String(freshness ?? '').trim().toLowerCase() === 'fresh';

  const status = isFresh ? 'FRESH' : 'STALE';

  const description = isFresh
    ? `${source}에서 정상 응답을 받아 조회 성공 상태입니다. ` +
      '표시된 값은 모델 기반 데이터이며, 관측소 실측값과 다를 수 있습니다. ' +
      'FRESH는 응답이 정상이라는 뜻일 뿐, 실제 날씨와의 일치나 정확도를 보증하지 않습니다.'
    : 'API 실패 또는 기준 시각 경과로 새 데이터를 받지 못해, ' +
      '마지막 정상 조회값(이전 조회 결과)을 표시 중입니다. ' +
      '지금의 날씨를 반영하지 않을 수 있으며, 모델 기반 값이라 관측소 실측값과 다를 수 있습니다. ' +
      '정확도도 보증하지 않습니다.';

  return { source, location, providerTime, status, description };
}
