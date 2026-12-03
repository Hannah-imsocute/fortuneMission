const form = document.querySelector('#fortune-form');
const birthTime = document.querySelector('#birth-time');
const birthTimeUnknown = document.querySelector('#birth-time-unknown');
const birthTimeHint = document.querySelector('#birth-time-hint');
const generateButton = document.querySelector('#generate-button');
const loadingMessage = document.querySelector('#loading-message');
const errorMessage = document.querySelector('#error-message');
const resultCard = document.querySelector('.result-card');
const exportStatus = document.querySelector('#export-status');
const elementSymbols = {
  목: ['木', '봄에 새싹이 뻗어 나가듯, 새로운 일을 시작하고 꾸준히 키워 가는 성장을 상징해요.'],
  화: ['火', '불이 주변을 밝히고 데우듯, 열정을 행동으로 옮기고 생각과 감정을 표현하는 힘을 상징해요.'],
  토: ['土', '땅이 뿌리를 받쳐 주듯, 일상의 기반을 다지고 변화 속에서 균형을 잡는 힘을 상징해요.'],
  금: ['金', '금속으로 만든 도구가 모양을 다듬듯, 기준을 세우고 필요한 것을 골라 정리하는 힘을 상징해요.'],
  수: ['水', '물이 지형을 따라 흐르듯, 상황에 맞춰 유연하게 움직이고 깊이 생각하는 힘을 상징해요.'],
};
let currentResult;

const preview = new URLSearchParams(location.search).get('preview') === '1';
const localPreview = location.protocol === 'file:' || ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
const sampleLink = document.querySelector('#sample-link');
sampleLink.hidden = !preview && !localPreview;
const elementColors = { 목: '#6bea91', 화: '#ff5353', 토: '#e4b758', 금: '#d7e5f2', 수: '#80e5ec' };

function sampleResult() {
  return {
    date: new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' }).format(new Date()),
    assumedBirthTime: birthTimeUnknown.checked ? '12:00' : null,
    saju: {
      yearPillar: '甲子', monthPillar: '丙寅', dayPillar: '庚申', timePillar: '壬午',
      elements: { 목: 2, 화: 2, 토: 0, 금: 2, 수: 2 },
    },
    summary: '흐트러진 생각을 한 줄로 정리해 보세요. 작은 정리가 다음 움직임의 방향을 알려줍니다.',
    quests: ['미뤄 둔 일 하나를 골라 첫 단계를 시작하세요.', '10분 동안 평소와 다른 길을 걸어보세요.', '오늘 발견한 작은 변화를 한 문장으로 남겨보세요.'],
  };
}

if (preview) {
  document.querySelector('#preview-notice').hidden = false;
  document.querySelector('#birth-date').value = '2000-01-01';
  birthTime.value = '12:00';
}

document.querySelectorAll('a[href="#input"]').forEach((link) => {
  link.addEventListener('click', () => fateSphere.approach());
});
form.addEventListener('input', () => fateSphere.input());


function updateBirthTimeInput() {
  birthTime.disabled = birthTimeUnknown.checked;
  birthTime.required = !birthTimeUnknown.checked;
  birthTimeHint.hidden = !birthTimeUnknown.checked;
}

birthTimeUnknown.addEventListener('change', updateBirthTimeInput);
updateBirthTimeInput();

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  generateButton.disabled = true;
  generateButton.firstElementChild.textContent = '미션을 만들고 있어요';
  loadingMessage.hidden = false;
  errorMessage.hidden = true;
  resultCard.setAttribute('aria-busy', 'true');
  fateSphere.loading(true);

  try {
    if (preview) {
      renderResult(sampleResult());
      return;
    }
    const payload = Object.fromEntries(new FormData(form));
    payload.birthTimeUnknown = birthTimeUnknown.checked;
    const response = await fetch('/api/fortunes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!response.ok) {
      const error = await response.json().catch(() => null);
      throw new Error(error?.message || '운세를 생성하지 못했습니다. 다시 시도해주세요.');
    }
    const result = await response.json();
    renderResult(result);
  } catch (error) {
    errorMessage.textContent = error instanceof TypeError
      ? '서버에 연결하지 못했습니다. 연결 상태를 확인한 후 다시 시도해주세요.'
      : error.message;
    errorMessage.hidden = false;
  } finally {
    generateButton.disabled = false;
    generateButton.firstElementChild.textContent = '오늘의 미션 받기';
    loadingMessage.hidden = true;
    resultCard.setAttribute('aria-busy', 'false');
    fateSphere.loading(false);
  }
});

function renderResult(result) {
  currentResult = result;
  document.querySelector('#result-date').textContent = `${result.date} · ${preview ? '미리보기 샘플' : '나를 위한 오늘의 기록'}`;
  document.querySelector('#summary').textContent = result.summary;
  const timeNote = document.querySelector('#assumed-birth-time');
  timeNote.textContent = assumedBirthTimeNote(result);
  timeNote.hidden = !result.assumedBirthTime;
  exportStatus.textContent = '';

  const pillars = document.querySelector('#pillars');
  pillars.replaceChildren();
  for (const [label, key] of [['년주', 'yearPillar'], ['월주', 'monthPillar'], ['일주', 'dayPillar'], ['시주', 'timePillar']]) {
    const item = document.createElement('div');
    const name = document.createElement('span');
    const value = document.createElement('strong');
    name.textContent = key === 'timePillar' && result.assumedBirthTime ? '시주 (추정)' : label;
    value.textContent = result.saju[key];
    item.append(name, value);
    pillars.append(item);
  }

  const elements = document.querySelector('#elements');
  elements.replaceChildren();
  for (const [name, [hanja, meaning]] of Object.entries(elementSymbols)) {
    const item = document.createElement('div');
    const term = document.createElement('dt');
    const label = document.createElement('strong');
    const count = document.createElement('span');
    const description = document.createElement('dd');
    label.textContent = `${name}(${hanja})`;
    count.textContent = `${result.saju.elements[name]}개`;
    description.textContent = meaning;
    const meter = document.createElement('span');
    meter.className = 'element-meter';
    meter.setAttribute('aria-hidden', 'true');
    meter.style.setProperty('--element-color', elementColors[name]);
    for (let index = 0; index < 8; index += 1) {
      const mark = document.createElement('i');
      mark.classList.toggle('active', index < result.saju.elements[name]);
      meter.append(mark);
    }
    term.append(label, meter, count);
    item.append(term, description);
    elements.append(item);
  }

  const quests = document.querySelector('#quests');
  quests.replaceChildren();
  result.quests.forEach((quest) => {
    const item = document.createElement('li');
    const label = document.createElement('label');
    const checkbox = document.createElement('input');
    const text = document.createElement('span');
    checkbox.type = 'checkbox';
    text.textContent = quest;
    checkbox.addEventListener('change', () => {
      if (checkbox.checked) fateSphere.mission();
      document.querySelector('#quest-count').textContent = `${quests.querySelectorAll('input:checked').length} / 3 완료`;
    });
    label.append(checkbox, text);
    item.append(label);
    quests.append(item);
  });
  document.querySelector('#quest-count').textContent = '0 / 3 완료';
  document.querySelector('#empty-result').hidden = true;
  document.querySelector('#fortune-result').hidden = false;
  fateSphere.result(result.saju.elements);
  document.querySelector('#result-title').focus({ preventScroll: true });
  resultCard.scrollIntoView({ block: 'start' });
}

function assumedBirthTimeNote(result) {
  return result.assumedBirthTime
    ? `출생시간을 몰라 한국시간 ${result.assumedBirthTime} 기준으로 계산했어요.`
    : '';
}

function resultText() {
  const { date, saju, summary, quests } = currentResult;
  const timePillarLabel = currentResult.assumedBirthTime ? '시주 (추정)' : '시주';
  return [
    `포춘미션 · ${date}`,
    '',
    `사주: 년주 ${saju.yearPillar} / 월주 ${saju.monthPillar} / 일주 ${saju.dayPillar} / ${timePillarLabel} ${saju.timePillar}`,
    ...(currentResult.assumedBirthTime ? [assumedBirthTimeNote(currentResult)] : []),
    `오행: ${Object.entries(saju.elements).map(([name, count]) => `${name} ${count}`).join(' / ')}`,
    '',
    '[오늘의 운세]',
    summary,
    '',
    '[오늘의 미션]',
    ...quests.map((quest, index) => `${index + 1}. ${quest}`),
  ].join('\n');
}

document.querySelector('#copy-button').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(resultText());
    exportStatus.textContent = '답변을 복사했습니다.';
  } catch {
    exportStatus.textContent = '이 브라우저에서는 복사할 수 없습니다. 텍스트 다운로드를 이용해주세요.';
  }
});

document.querySelector('#download-button').addEventListener('click', () => {
  const url = URL.createObjectURL(new Blob([resultText()], { type: 'text/plain;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `fortune-mission-${currentResult.date}.txt`;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  exportStatus.textContent = '답변을 텍스트 파일로 내려받았습니다.';
});

// An explicit preview link can open the result without submitting the form.
if (preview) {
  const openSample = () => {
    if (location.hash === '#result') renderResult(sampleResult());
  };
  window.addEventListener('hashchange', openSample);
  openSample();
}
