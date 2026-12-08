const $ = (selector) => document.querySelector(selector);
const form = $('#fortune-form');
const hour = $('#birth-hour');
const minute = $('#birth-minute');
const meridiem = $('#meridiem');
const clock = $('#birth-time');
const openTime = $('#open-time');
const unknown = $('#birth-time-unknown');
const generateButton = $('#generate-button');
const loadingMessage = $('#loading-message');
const errorMessage = $('#error-message');
const resultCard = $('#result');
const atmosphere = $('#element-atmosphere');
const particleLayer = atmosphere.querySelector('.atmosphere-particles');
const elementPriority = ['목', '화', '토', '금', '수'];
const atmosphereObserver = new IntersectionObserver(([entry]) => {
  atmosphere.classList.toggle('in-view', entry.isIntersecting);
});
atmosphereObserver.observe($('#dna-stage'));
const exportStatus = $('#export-status');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const elementSymbols = {
  목: ['木', '#6bea91', '봄에 새싹이 뻗어 나가듯, 새로운 일을 시작하고 꾸준히 키워 가는 성장을 상징해요.'],
  화: ['火', '#ff6854', '불이 주변을 밝히고 데우듯, 열정을 행동으로 옮기고 생각과 감정을 표현하는 힘을 상징해요.'],
  토: ['土', '#e4b758', '땅이 뿌리를 받쳐 주듯, 일상의 기반을 다지고 변화 속에서 균형을 잡는 힘을 상징해요.'],
  금: ['金', '#d7e5f2', '금속으로 만든 도구가 모양을 다듬듯, 기준을 세우고 필요한 것을 골라 정리하는 힘을 상징해요.'],
  수: ['水', '#80e5ec', '물이 지형을 따라 흐르듯, 상황에 맞춰 유연하게 움직이고 깊이 생각하는 힘을 상징해요.'],
};
const pillarLabels = [['년주', 'yearPillar'], ['월주', 'monthPillar'], ['일주', 'dayPillar'], ['시주', 'timePillar']];
const levels = ['DORMANT', 'AWAKENING', 'RESONANCE', 'COMPLETE'];
let currentResult;
let selectedElement;
let hoveredElement;
let countFrame = 0;
let orbitObserver;

const twoDigits = (value) => String(value).padStart(2, '0');
function validTimePart(field) {
  return /^\d{1,2}$/.test(field.value) &&
    (field === hour ? +field.value >= 1 && +field.value <= 12 : +field.value <= 59);
}

function timeValue() {
  return `${twoDigits((+hour.value % 12) + (meridiem.value === 'pm' ? 12 : 0))}:${twoDigits(minute.value)}`;
}

for (const field of [hour, minute]) {
  field.addEventListener('input', (event) => {
    field.value = field.value.replace(/\D/g, '').slice(0, 2);
    field.setCustomValidity(field.value && !validTimePart(field)
      ? field === hour ? '시는 1부터 12까지 입력해주세요.' : '분은 0부터 59까지 입력해주세요.'
      : '');
    const completeHour = field.value.length === 2 || +field.value >= 2;
    if (field === hour && completeHour && validTimePart(field) && event.inputType?.startsWith('insert')) {
      minute.focus();
      minute.select();
    }
  });
  field.addEventListener('blur', () => {
    if (validTimePart(field)) field.value = twoDigits(field.value);
  });
}

openTime.addEventListener('click', () => {
  clock.value = validTimePart(hour) && validTimePart(minute) ? timeValue() : '';
  try {
    clock.showPicker();
  } catch {
    clock.classList.add('native-time-visible');
    clock.tabIndex = 0;
    clock.removeAttribute('aria-hidden');
    clock.setAttribute('aria-label', '출생시간 선택');
    clock.focus();
  }
});

clock.addEventListener('change', () => {
  if (!clock.value) return;
  const [h, m] = clock.value.split(':').map(Number);
  hour.value = twoDigits(h % 12 || 12);
  minute.value = twoDigits(m);
  meridiem.value = h >= 12 ? 'pm' : 'am';
  hour.setCustomValidity('');
  minute.setCustomValidity('');
});

function updateBirthTimeInput() {
  $('#time-fields').disabled = unknown.checked;
  $('#birth-time-hint').hidden = !unknown.checked;
}
unknown.addEventListener('change', updateBirthTimeInput);
updateBirthTimeInput();
$('#birth-date').max = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' }).format(new Date());
form.addEventListener('input', () => fateSphere.input());

function responseIsValid(result) {
  return typeof result?.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(result.date) &&
    typeof result.summary === 'string' && result.summary.trim() &&
    pillarLabels.every(([, key]) => typeof result.saju?.[key] === 'string' && result.saju[key].trim()) &&
    Object.keys(elementSymbols).every((key) => Number.isInteger(result.saju.elements?.[key]) && result.saju.elements[key] >= 0) &&
    Array.isArray(result.quests) && result.quests.length === 3 &&
    result.quests.every((quest) => typeof quest === 'string' && quest.trim());
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (generateButton.disabled || !form.reportValidity()) return;
  const payload = {
    birthDate: $('#birth-date').value,
    gender: $('#gender').value,
    birthTimeUnknown: unknown.checked,
    ...(!unknown.checked && { birthTime: timeValue() }),
  };
  const controller = new AbortController();
  const deadline = setTimeout(() => controller.abort(), 330_000);
  generateButton.disabled = true;
  generateButton.firstElementChild.textContent = '해독 중';
  loadingMessage.hidden = false;
  errorMessage.hidden = true;
  resultCard.setAttribute('aria-busy', 'true');
  fateSphere.loading(true);

  try {
    const response = await fetch('/api/fortunes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      cache: 'no-store',
      signal: controller.signal,
    });
    const data = await response.json().catch((error) => {
      if (controller.signal.aborted) throw error;
      return null;
    });
    if (!response.ok) {
      const messages = {
        404: '운세 API를 찾지 못했어요. 프로젝트의 start.bat로 실행한 뒤 localhost:3001에서 접속해주세요.',
        405: '이 서버는 운세 요청을 처리하지 않아요. 프로젝트의 start.bat로 실행한 뒤 localhost:3001에서 접속해주세요.',
        501: '정적 미리보기에서는 운세를 만들 수 없어요. 프로젝트의 start.bat로 실행한 뒤 localhost:3001에서 접속해주세요.',
        504: '서버 응답 시간이 초과됐어요. 잠시 후 다시 시도해주세요.',
      };
      throw new Error(messages[response.status] || data?.message || `운세 요청을 처리하지 못했어요 (HTTP ${response.status}). 다시 시도해주세요.`);
    }
    if (!responseIsValid(data)) throw new Error('운세 응답 형식을 확인할 수 없어요. 잠시 후 다시 시도해주세요.');
    renderResult(data);
  } catch (error) {
    errorMessage.textContent = controller.signal.aborted
      ? '브라우저의 응답 대기 시간이 초과됐어요. 잠시 후 다시 시도해주세요.'
      : error instanceof TypeError
        ? 'Spring Boot 서버에 연결하지 못했어요. 서버가 실행 중인지 확인한 후 다시 시도해주세요.'
        : error.message;
    errorMessage.hidden = false;
  } finally {
    clearTimeout(deadline);
    generateButton.disabled = false;
    generateButton.firstElementChild.textContent = '오늘의 미션 받기';
    loadingMessage.hidden = true;
    resultCard.setAttribute('aria-busy', 'false');
    fateSphere.loading(false);
  }
});

function showElement(name, preview = false) {
  if (preview) hoveredElement = name;
  else selectedElement = selectedElement === name ? null : name;

  fateSphere.element(hoveredElement || selectedElement);
  for (const button of $('#elements').children) {
    button.setAttribute('aria-pressed', String(button.dataset.element === selectedElement));
  }
  $('#element-detail').hidden = !selectedElement;
  if (!selectedElement || preview) return;
  const [hanja, , meaning] = elementSymbols[selectedElement];
  $('#element-name').textContent = `${selectedElement}(${hanja}) · ${currentResult.saju.elements[selectedElement]}개`;
  $('#element-meaning').textContent = meaning;
  $('#element-mission').textContent = currentResult.quests.filter((quest) =>
    quest.split('·', 1)[0].trim() === selectedElement).join('\n') || '오늘 배정된 관련 미션이 없어요.';
}

function renderElements(counts) {
  cancelAnimationFrame(countFrame);
  orbitObserver?.disconnect();
  const stage = $('#dna-stage');
  stage.classList.remove('orbit-ready');
  const elements = $('#elements');
  elements.replaceChildren();
  const minimum = Math.min(...Object.values(counts));
  const entries = Object.entries(elementSymbols).map(([name, [hanja, color]], index) => {
    const button = document.createElement('button');
    const label = document.createElement('strong');
    const value = document.createElement('span');
    const total = counts[name];
    button.type = 'button';
    button.dataset.element = name;
    button.setAttribute('aria-label', `${name}(${hanja}) ${total}개`);
    button.setAttribute('aria-pressed', 'false');
    button.style.setProperty('--orbit-index', index);
    button.style.setProperty('--element-color', color);
    button.style.setProperty('--count', total);
    button.classList.toggle('scarce', total === minimum);
    label.textContent = `${name} ${hanja}`;
    value.textContent = motion.matches ? total : 0;
    button.append(label, value);
    button.addEventListener('pointerenter', (event) => {
      if (event.pointerType === 'mouse') showElement(name, true);
    });
    button.addEventListener('pointerleave', () => showElement(null, true));
    button.addEventListener('click', () => {
      hoveredElement = null;
      showElement(name);
    });
    elements.append(button);
    return { value, total };
  });
  if (motion.matches) return;
  orbitObserver = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    orbitObserver.disconnect();
    stage.classList.add('orbit-ready');
    const start = performance.now();
    function count(now) {
      entries.forEach(({ value, total }, index) => {
        const progress = Math.max(0, Math.min(1, (now - start - index * 85) / 560));
        value.textContent = Math.round(total * (1 - (1 - progress) ** 2));
      });
      if (!motion.matches && now - start < 900) countFrame = requestAnimationFrame(count);
      else entries.forEach(({ value, total }) => { value.textContent = total; });
    }
    countFrame = requestAnimationFrame(count);
  }, { threshold: .2 });
  orbitObserver.observe(stage);
}

function updateEvolution(increased = false) {
  const level = $('#quests').querySelectorAll('input:checked').length;
  $('#quest-count').textContent = `${level} / 3 완료`;
  $('#evolution').textContent = `LEVEL 0${level} — ${levels[level]}`;
  $('#complete').hidden = level !== 3;
  fateSphere.evolution(level, increased);
}

function renderAtmosphere(counts) {
  // Keep the earlier element when counts tie, independently of the API key order.
  const dominant = elementPriority.reduce((first, element) =>
    counts[element] > counts[first] ? element : first);
  document.body.dataset.dominantElement = dominant;
  resultCard.dataset.dominantElement = dominant;

  const particles = Array.from({ length: dominant === '수' ? 5 : 34 }, (_, index) => {
    const particle = document.createElement('span');
    particle.className = 'atmosphere-particle';
    particle.style.setProperty('--x', `${(index * 37 + 11) % 97}%`);
    particle.style.setProperty('--y', `${12 + (index * 23) % 79}%`);
    particle.style.setProperty('--scale', (index * 7 % 13) / 12 + .45);
    particle.style.setProperty('--duration', `${8 + (index * 3 % 11)}s`);
    particle.style.setProperty('--delay', `${-index * 1.41}s`);
    particle.style.setProperty('--wave-index', index);
    return particle;
  });
  particleLayer.replaceChildren(...particles);
  atmosphere.hidden = false;
  elementAura.show(dominant);

  resultCard.classList.remove('result-reveal');
  // Restart the reveal on repeat submissions before the browser paints.
  void resultCard.offsetWidth;
  resultCard.classList.add('result-reveal');
}

function renderResult(result) {
  currentResult = result;
  selectedElement = hoveredElement = null;
  $('#element-detail').hidden = true;
  $('#result-date').textContent = result.date;
  $('#summary').textContent = result.summary;
  const timeNote = $('#assumed-birth-time');
  timeNote.textContent = assumedBirthTimeNote(result);
  timeNote.hidden = !result.assumedBirthTime;
  exportStatus.textContent = '';

  const pillars = $('#pillars');
  pillars.replaceChildren();
  for (const [label, key] of pillarLabels) {
    const item = document.createElement('div');
    const name = document.createElement('span');
    const value = document.createElement('strong');
    name.textContent = key === 'timePillar' && result.assumedBirthTime ? '시주 (추정)' : label;
    value.textContent = result.saju[key];
    item.append(name, value);
    pillars.append(item);
  }
  renderElements(result.saju.elements);

  const quests = $('#quests');
  quests.replaceChildren();
  for (const quest of result.quests) {
    const item = document.createElement('li');
    const label = document.createElement('label');
    const checkbox = document.createElement('input');
    const text = document.createElement('span');
    checkbox.type = 'checkbox';
    text.textContent = quest;
    checkbox.addEventListener('change', () => updateEvolution(checkbox.checked));
    label.append(checkbox, text);
    item.append(label);
    quests.append(item);
  }
  $('#empty-result').hidden = true;
  $('#fortune-result').hidden = false;
  renderAtmosphere(result.saju.elements);
  fateSphere.result(result.saju);
  updateEvolution();
  $('#result-title').focus({ preventScroll: true });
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
