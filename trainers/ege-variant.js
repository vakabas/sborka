'use strict';

const egeVariant = (() => {
  const base = '/ege/variant';
  const storageKey = 'sborka.ege.variant.v1';
  const routePattern = /^\/ege\/variant(?:\/(result|[1-9]|1\d|2[0-7]))?$/;
  const testScores = [
    0, 7, 14, 20, 27, 34, 40, 43, 46, 48,
    51, 54, 56, 59, 62, 64, 67, 70, 72, 75,
    78, 80, 83, 85, 88, 90, 93, 95, 98, 100
  ];
  const passingScore = 40;
  const maxPrimaryScore = testScores.length - 1;
  let attempt;

  function createAttempt() {
    const picks = [];
    for (let n = 1; n <= topics.length; n++) {
      // The three game questions must come from the same set of rules.
      picks.push(n === 20 || n === 21 ? picks[18] : Math.floor(Math.random() * topicExercises(n).length));
    }
    return { picks, answers: topics.map(() => ''), current: 1, finished: false };
  }

  function save() {
    try { sessionStorage.setItem(storageKey, JSON.stringify(attempt)); } catch { /* Keep the attempt in memory. */ }
  }

  function restore() {
    if (attempt) return attempt;
    try {
      const data = JSON.parse(sessionStorage.getItem(storageKey));
      if (data && Array.isArray(data.picks) && data.picks.length === topics.length &&
          data.picks.every((i, n) => Number.isInteger(i) && topicExercises(n + 1)[i]) &&
          data.picks[18] === data.picks[19] && data.picks[18] === data.picks[20] &&
          Array.isArray(data.answers) && data.answers.length === topics.length &&
          data.answers.every(answer => typeof answer === 'string') &&
          Number.isInteger(data.current) && data.current >= 1 && data.current <= topics.length &&
          typeof data.finished === 'boolean') attempt = data;
    } catch { /* Missing or unusable storage starts a fresh session. */ }
    return attempt;
  }

  function launcher() {
    const saved = restore();
    const label = !saved ? 'Сгенерировать вариант' : saved.finished ? 'Открыть результат' : 'Продолжить вариант';
    return `<a class="variant-launch" href="#${base}">
      <svg viewBox="0 0 64 60" width="60" height="56" fill="none" aria-hidden="true">
        <g stroke="#493029" stroke-width="2.1" stroke-linejoin="round">
          <rect x="11" y="12" width="29" height="37" rx="4" fill="#d78a70" transform="rotate(-13 25 30)"/>
          <rect x="18" y="8" width="30" height="39" rx="4" fill="#fff3db" transform="rotate(5 33 28)"/>
          <path d="m25 18 14 1m-15 6 10 .8m-11 5.2 7 .5" stroke-linecap="round"/>
          <path d="m33 35 12-6 13 6-1 14-12 6-12-7z" fill="#bd6553"/>
          <path d="m33 35 12 6 13-6-13-6z" fill="#ffe1aa"/>
          <path d="m33 35 12 6v14l-12-7z" fill="#eea284"/>
        </g>
        <g fill="#4a302b"><ellipse cx="45" cy="35" rx="2" ry="1.2"/><circle cx="36.8" cy="40.6" r="1.35"/><circle cx="41" cy="47.7" r="1.35"/><circle cx="49" cy="47.5" r="1.35"/><circle cx="54" cy="40.8" r="1.35"/></g>
      </svg><span><strong>${label}</strong><small>27 заданий с проверкой ответов</small></span>${icon('arrow')}</a>`;
  }

  function exercise(n) {
    return topicExercises(n)[attempt.picks[n - 1]];
  }

  function key(n) {
    const item = exercise(n);
    return isGame(n) ? item.answers[n] : item.answer;
  }

  function normalize(value) {
    return value.trim().replace(/\s+/gu, ' ').toLowerCase();
  }

  function status(n) {
    const input = normalize(attempt.answers[n - 1]);
    return !input ? 'skip' : input === normalize(key(n)) ? 'right' : 'wrong';
  }

  function primaryPoints(n, state) {
    if (n < 26) return Number(state === 'right');
    if (state === 'right') return 2;
    if (state === 'skip') return 0;

    // Archived task 27 answers can contain two pairs instead of two single values.
    const expected = normalize(key(n)).split(' ');
    const actual = normalize(attempt.answers[n - 1]).split(' ');
    if (actual.length > expected.length) return 0;

    const partSize = expected.length / 2;
    const first = expected.slice(0, partSize).join(' ');
    const second = expected.slice(partSize).join(' ');
    const actualFirst = actual.slice(0, partSize).join(' ');
    const actualSecond = actual.slice(partSize).join(' ');
    const onePartCorrect = actualFirst === first || actualSecond === second;
    const swappedParts = actualFirst === second && actualSecond === first;
    return Number(onePartCorrect || swappedParts);
  }

  const labels = { right: 'Верно', wrong: 'Ошибка', skip: 'Пропущено' };
  const answeredCount = () => attempt.answers.filter(value => value.trim()).length;
  const url = part => '#' + base + '/' + part;

  function question(n) {
    const item = exercise(n);
    const title = topics[n - 1];
    const choices = topics.map((topic, i) => `<a href="${url(i + 1)}"
      aria-label="Задание ${i + 1}. ${safe(topic)}${attempt.answers[i].trim() ? '. Ответ введён' : ''}"
      class="${attempt.answers[i].trim() ? 'filled' : ''}" ${n === i + 1 ? 'aria-current="page"' : ''}>${i + 1}</a>`).join('');
    return `<section class="variant-wrap">
      <p class="exam-subject">Задание ${n} из ${topics.length}</p><h1>${safe(title)}</h1>
      <details class="exercise-selector variant-selector"><summary>Перейти к заданию <span data-progress>Заполнено ${answeredCount()} из ${topics.length}</span></summary>
        <div class="exercise-index">${choices}</div></details>
      <article class="exercise-card"><h2>Условие задачи</h2><p class="exercise-meta">${safe(item.source)}</p>
        ${exerciseMaterial(item, n)}
        <div class="variant-field"><label for="variant-answer">Ваш ответ</label>
          <textarea id="variant-answer" rows="${Math.max(2, key(n).split('\n').length)}" spellcheck="false" aria-describedby="variant-hint">${safe(attempt.answers[n - 1])}</textarea>
          <small id="variant-hint">Если значений несколько, разделяйте их пробелами или переносами строк.</small></div>
      </article>
      <div class="variant-actions">
        ${n > 1 ? `<a class="variant-secondary" href="${url(n - 1)}">Назад</a>` : ''}
        ${n < topics.length ? `<a class="variant-primary" href="${url(n + 1)}">Дальше ${icon('arrow')}</a>` : ''}
        <button type="button" class="${n === topics.length ? 'variant-primary' : 'variant-finish'}" data-finish>Завершить вариант</button>
      </div></section>`;
  }

  function result() {
    const counts = { right: 0, wrong: 0, skip: 0 };
    let primaryScore = 0;
    const rows = topics.map((topic, i) => {
      const n = i + 1;
      const state = status(n);
      counts[state]++;
      const points = primaryPoints(n, state);
      primaryScore += points;
      return `<details class="variant-row"><summary><span class="variant-number">${String(n).padStart(2, '0')}</span>
        <span>${safe(topic)}</span><span class="variant-state ${state}">${points === 1 && n >= 26 ? 'Частично верно' : labels[state]}</span></summary>
        <div class="variant-review"><div class="variant-pair">
          <div><small>Ваш ответ</small><p class="answer-value">${safe(attempt.answers[i].trim() || '—')}</p></div>
          <div><small>Правильный ответ</small><p class="answer-value">${safe(key(n))}</p></div></div>
          ${exerciseMaterial(exercise(n), n)}</div></details>`;
    }).join('');
    const testScore = testScores[primaryScore];
    const passingStatus = testScore >= passingScore ? 'Порог достигнут' : 'Порог не достигнут';
    const percent = Math.round(counts.right * 100 / topics.length);
    return `<section class="variant-wrap"><p class="exam-subject">Тренировочный вариант</p><h1>Результат варианта</h1>
      <div class="variant-score">
        <div class="variant-ring" style="--score:${percent}%"><b>${percent}%</b></div>
        <div>
          <h2>Тестовые баллы — ${testScore} из 100</h2>
          <p>Первичные баллы — ${primaryScore} из ${maxPrimaryScore}</p>
          <p>${passingStatus} (минимум — ${passingScore} из 100)</p>
          <p>Верно ${counts.right} из ${topics.length}, с ошибкой — ${counts.wrong}, пропущено — ${counts.skip}</p>
        </div>
      </div>
      <div class="variant-review-head"><h2>Проверка ответов</h2><button class="variant-secondary" type="button" data-new>Новый вариант</button></div>
      <p class="variant-note">Откройте задание, чтобы сверить свой ответ с правильным.</p>
      ${rows}</section>`;
  }

  function page(route) {
    if (!restore()) attempt = createAttempt();
    const part = routePattern.exec(route)[1];
    if (!attempt.finished && part && part !== 'result') attempt.current = Number(part);
    const canonical = url(attempt.finished ? 'result' : attempt.current);
    if (canonical !== location.hash) history.replaceState(null, '', canonical);
    save();
    const title = attempt.finished ? 'Результат варианта' : 'Тренировочный вариант';
    return { title, html: crumb([['ЕГЭ', '#/ege'], [title]]) + (attempt.finished ? result() : question(attempt.current)) };
  }

  function mount(root) {
    const field = root.querySelector('#variant-answer');
    if (field) {
      field.addEventListener('input', () => {
        attempt.answers[attempt.current - 1] = field.value;
        save();
        root.querySelector('[data-progress]').textContent = `Заполнено ${answeredCount()} из ${topics.length}`;
        const current = root.querySelector('.exercise-index [aria-current]');
        const filled = Boolean(field.value.trim());
        current.classList.toggle('filled', filled);
        current.setAttribute('aria-label', `Задание ${attempt.current}. ${topics[attempt.current - 1]}${filled ? '. Ответ введён' : ''}`);
      });
      root.querySelector('[data-finish]').addEventListener('click', () => {
        const skipped = topics.length - answeredCount();
        if (skipped && !window.confirm(`Осталось без ответа: ${skipped} из ${topics.length}. Завершить вариант?`)) return;
        attempt.finished = true;
        save();
        location.hash = url('result');
      });
    } else {
      root.querySelector('[data-new]').addEventListener('click', () => {
        attempt = createAttempt();
        save();
        location.hash = url(1);
      });
    }
  }

  return { matches: route => routePattern.test(route), launcher, page, mount };
})();
