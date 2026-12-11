'use strict';

const egeVariant = (() => {
  const base = '/ege/variant';
  const routePattern = /^\/ege\/variant(?:\/setup(?:\/(?<setupCode>[\w.-]+))?|(?:(?<training>\/training)|\/group\/(?<code>[\w.-]+))?(?:\/(?<part>result|[1-9]|1\d|2[0-7]))?)$/;
  const soloMode = { group: null, training: false };
  const trainingMode = { group: null, training: true };
  const legacyKey = 'sborka.ege.variant.v1';
  const storagePrefix = 'sborka.kege.v2.';
  const duration = 235;
  const minute = 60_000;
  const testScores = [
    0, 7, 14, 20, 27, 34, 40, 43, 46, 48,
    51, 54, 56, 59, 62, 64, 67, 70, 72, 75,
    78, 80, 83, 85, 88, 90, 93, 95, 98, 100
  ];
  const maxPrimaryScore = testScores.length - 1;
  const passingScore = 40;
  const labels = { right: 'Верно', partial: 'Частично верно', wrong: 'Ошибка', skip: 'Пропущено' };
  const normalize = value => value.trim().replace(/\s+/gu, ' ').toLowerCase();
  const url = ({ group, training }, part) =>
    '#' + base + (group ? '/group/' + group.code : training ? '/training' : '') + (part ? '/' + part : '');
  const setupUrl = code => '#' + base + '/setup' + (code ? '/' + code : '');
  const taskNumbers = () => topics.map((_, i) => i + 1);
  const numberOfTasks = () => topics.length;
  const recordId = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), byte => byte.toString(16).padStart(2, '0')).join('');

  const volatileStorage = new Map();
  let activeTimer;
  let bankReferences;

  function readLocal(key) {
    if (volatileStorage.has(key)) return volatileStorage.get(key);
    try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
  }

  function writeLocal(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      volatileStorage.delete(key);
      return true;
    } catch {
      volatileStorage.set(key, value);
      return false;
    }
  }

  function fingerprint(item) {
    // Identify each published exercise across additions and reordering in the bank.
    let hash = 2166136261;
    const text = JSON.stringify(item);
    for (let i = 0; i < text.length; i++) {
      hash = Math.imul(hash ^ text.charCodeAt(i), 16777619);
    }
    return (hash >>> 0).toString(36);
  }

  function references() {
    bankReferences ??= taskNumbers().map(n => topicExercises(n).map(fingerprint));
    return bankReferences;
  }

  function randomPicks() {
    const picks = [];
    for (const n of taskNumbers()) {
      // The three game questions use one set of rules.
      picks.push(n === 20 || n === 21 ? picks[18] : Math.floor(Math.random() * topicExercises(n).length));
    }
    return picks;
  }

  function groupCode(minutes, picks) {
    const ids = picks.map((pick, i) => references()[i][pick]);
    return [1, minutes, recordId(), ...ids].join('.');
  }

  function readGroup(code) {
    const [version, time, id, ...refs] = code.split('.');
    const minutes = Number(time);
    if (version !== '1' || !/^[1-9]\d{0,2}$/.test(time) || !/^[0-9a-f]{12}$/.test(id) || refs.length !== numberOfTasks()) return null;
    const picks = refs.map((ref, i) => references()[i].indexOf(ref));
    return picks.includes(-1) || picks[18] !== picks[19] || picks[18] !== picks[20] ? null : { code, minutes, picks };
  }

  const attemptKey = ({ group, training }) => storagePrefix + 'attempt.' + (group?.code ?? (training ? 'training' : 'solo'));
  const reportsKey = group => storagePrefix + 'reports.' + group.code;
  const exercise = (picks, n) => topicExercises(n)[picks[n - 1]];

  function answerLayout(picks, n) {
    const item = exercise(picks, n);
    const key = isGame(n) ? item.answers[n] : item.answer;
    return key.trim().split(/\r?\n/u).map(row => row.trim().split(/\s+/u));
  }

  function createAttempt({ group, training }, participant = '', picks = group?.picks ?? randomPicks()) {
    const startedAt = Date.now();
    return {
      id: recordId(), picks, participant, startedAt, deadline: training ? null : startedAt + (group?.minutes ?? duration) * minute,
      current: 1, endedAt: null, answers: taskNumbers().map(n => answerLayout(picks, n).flat().map(() => ''))
    };
  }

  function validAnswers(answers, picks) {
    return Array.isArray(answers) && answers.length === numberOfTasks() &&
      answers.every((cells, i) => Array.isArray(cells) && cells.length === answerLayout(picks, i + 1).flat().length &&
        cells.every(cell => typeof cell === 'string'));
  }

  function validPicks(picks) {
    return Array.isArray(picks) && picks.length === numberOfTasks() &&
      picks.every((pick, i) => Number.isInteger(pick) && topicExercises(i + 1)[pick]) &&
      picks[18] === picks[19] && picks[18] === picks[20];
  }

  function legacyAttempt() {
    try {
      const old = JSON.parse(sessionStorage.getItem(legacyKey));
      if (!old || !validPicks(old.picks) || !Array.isArray(old.answers) || old.answers.length !== numberOfTasks() ||
          !old.answers.every(value => typeof value === 'string') || !taskNumbers().includes(old.current)) return null;
      const attempt = createAttempt(trainingMode, '', old.picks);
      attempt.current = old.current;
      attempt.endedAt = old.finished ? attempt.startedAt : null;
      attempt.answers = old.answers.map((answer, i) => {
        const words = answer.trim().split(/\s+/u);
        const length = answerLayout(old.picks, i + 1).flat().length;
        return Array.from({ length }, (_, cell) => cell === length - 1 ? words.slice(cell).join(' ') : words[cell] ?? '');
      });
      return attempt;
    } catch { return null; }
  }

  function saveAttempt(mode, attempt) {
    return writeLocal(attemptKey(mode), { ...attempt, picks: attempt.picks.map((pick, i) => references()[i][pick]) });
  }

  function loadAttempt(mode) {
    const { group, training } = mode;
    const saved = readLocal(attemptKey(mode));
    if (saved && Array.isArray(saved.picks)) {
      const picks = saved.picks.map((ref, i) => references()[i]?.indexOf(ref));
      if (validPicks(picks) && validAnswers(saved.answers, picks) && taskNumbers().includes(saved.current) &&
          (!group || picks.every((pick, i) => pick === group.picks[i]))) return { ...saved, picks };
    }
    if (!training || saved) return null;
    const previous = legacyAttempt();
    if (previous) saveAttempt(mode, previous);
    return previous;
  }

  function launcher() {
    const card = (mode, title, iconName, intro, resume) => {
      const saved = loadAttempt(mode);
      const subtitle = !saved ? intro : saved.endedAt || expired(saved) ? 'Открыть результат' : resume;
      return `<a class="variant-launch" href="${url(mode)}"><span class="variant-launch-icon">${icon(iconName)}</span>
        <span><strong>${title}</strong><small>${subtitle}</small></span>${icon('arrow')}</a>`;
    };
    return `<div class="variant-launchers">
      ${card(trainingMode, 'Генератор вариантов', 'grid', 'Тренировка без таймера', 'Продолжить тренировку')}
      ${card(soloMode, 'Пробник КЕГЭ', 'file', 'Экзамен с таймером', 'Продолжить пробник')}
    </div><a class="variant-group-link" href="${setupUrl()}">Провести пробник для группы</a>`;
  }

  function answeredCount(attempt) {
    return attempt.answers.filter(cells => cells.some(value => value.trim())).length;
  }

  function mark(picks, n, cells) {
    const actual = cells.map(normalize);
    if (actual.every(value => !value)) return { state: 'skip', points: 0 };
    const expected = answerLayout(picks, n).flat().map(normalize);
    if (actual.every((value, i) => value === expected[i])) return { state: 'right', points: n < 26 ? 1 : 2 };
    if (n >= 26 && actual.every(value => !value.includes(' '))) {
      const half = expected.length / 2;
      const first = expected.slice(0, half).join(' ');
      const second = expected.slice(half).join(' ');
      const givenFirst = actual.slice(0, half).join(' ');
      const givenSecond = actual.slice(half).join(' ');
      if (givenFirst === first || givenSecond === second || (givenFirst === second && givenSecond === first)) {
        return { state: 'partial', points: 1 };
      }
    }
    return { state: 'wrong', points: 0 };
  }

  function grade(picks, answers) {
    const marks = answers.map((cells, i) => mark(picks, i + 1, cells));
    const primary = marks.reduce((score, item) => score + item.points, 0);
    return { marks, primary, test: testScores[primary] };
  }

  function startPage(group) {
    return `<section class="variant-wrap variant-intro">
      <p class="exam-subject">Информатика</p><h1>${group ? 'Групповой пробник КЕГЭ' : 'Станция КЕГЭ'}</h1>
      <div class="variant-facts"><span><strong>${numberOfTasks()}</strong> заданий</span><span><strong>${group?.minutes ?? duration}</strong> минут</span></div>
      <p class="variant-note">Вы сможете переходить между заданиями, скачивать файлы и менять ответы до сдачи. Таймер начнётся после запуска и продолжит идти при закрытии страницы.</p>
      <form class="variant-form" data-start>
        ${group ? '<label>Имя или код участника <input name="participant" autocomplete="off" maxlength="80" required></label>' : ''}
        <button class="variant-primary" type="submit">Начать пробник ${icon('arrow')}</button>
      </form>
    </section>`;
  }

  function answerFields(mode, picks, n, cells) {
    let index = 0;
    const layout = answerLayout(picks, n);
    const field = (label, i) => `<input type="text" data-cell="${i}" value="${safe(cells[i])}"
      aria-label="${label}" autocomplete="off" spellcheck="false">`;
    const content = cells.length === 1 ? field('Ответ', 0) : `<div class="variant-answer-grid" aria-label="Таблица ответа">${layout.map((row, r) =>
      `<div class="variant-answer-row" style="--columns:${row.length}">${row.map((_, c) =>
        field(`Строка ${r + 1}, столбец ${c + 1}`, index++)).join('')}</div>`).join('')}</div>`;
    return `<fieldset class="variant-field"><legend>Ваш ответ</legend>${content}
      <small data-save-status role="status">${volatileStorage.has(attemptKey(mode)) ? 'Хранилище браузера недоступно.' : 'Ответы сохраняются автоматически.'}</small></fieldset>`;
  }

  function timeText(ms) {
    const seconds = Math.max(0, Math.ceil(ms / 1000));
    return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
      .map(value => String(value).padStart(2, '0')).join(':');
  }

  function question(mode, attempt) {
    const { training } = mode;
    const n = attempt.current;
    const item = exercise(attempt.picks, n);
    const choices = topics.map((topic, i) => `<a href="${url(mode, i + 1)}" data-number="${i + 1}"
      aria-label="Задание ${i + 1}. ${safe(topic)}"
      class="${attempt.answers[i].some(value => value.trim()) ? 'filled' : ''}" ${n === i + 1 ? 'aria-current="page"' : ''}>${i + 1}</a>`).join('');
    return `<section class="variant-station">
      <div class="variant-toolbar">
        <div><h1>${training ? 'Тренировочный вариант' : 'Пробник КЕГЭ'}</h1><p data-progress aria-live="polite">Заполнено ${answeredCount(attempt)} из ${numberOfTasks()}</p></div>
        ${training ? '' : `<div class="variant-clock"><span>Осталось времени</span><time data-time role="timer">${timeText(attempt.deadline - Date.now())}</time></div>`}
        <button type="button" class="variant-secondary" data-finish>${training ? 'Завершить вариант' : 'Сдать работу'}</button>
      </div>
      <div class="variant-workspace">
        <nav class="variant-navigator" aria-label="Задания пробника"><h2>Задания</h2><div class="exercise-index">${choices}</div></nav>
        <div class="variant-task">
          <article class="exercise-card">
            <p class="exam-subject">Задание № ${n}</p><h2>${safe(topics[n - 1])}</h2>
            <p class="exercise-meta">${safe(item.source)}</p>${exerciseMaterial(item, n)}
            ${answerFields(mode, attempt.picks, n, attempt.answers[n - 1])}
          </article>
          <div class="variant-actions">
            ${n > 1 ? `<a class="variant-secondary" href="${url(mode, n - 1)}">Назад</a>` : ''}
            ${n < numberOfTasks() ? `<a class="variant-primary" href="${url(mode, n + 1)}">Дальше ${icon('arrow')}</a>` : ''}
          </div>
        </div>
      </div>
    </section>`;
  }

  function result({ group, training }, attempt) {
    const { marks, primary, test } = grade(attempt.picks, attempt.answers);
    const counts = { right: 0, partial: 0, wrong: 0, skip: 0 };
    const rows = marks.map(({ state, points }, i) => {
      const n = i + 1;
      counts[state]++;
      const content = `<span class="variant-number">${n}</span><span>${safe(topics[i])}</span>
        <span class="variant-state ${state}">${labels[state]} · ${points}/${n < 26 ? 1 : 2}</span>`;
      return group ? `<li class="variant-row variant-mark">${content}</li>` : `<details class="variant-row"><summary>${content}</summary>
        <div class="variant-review"><div class="variant-pair">
          <div><small>Ваш ответ</small><p class="answer-value">${safe(attempt.answers[i].join(' ').trim() || '—')}</p></div>
          <div><small>Правильный ответ</small><p class="answer-value">${safe(answerLayout(attempt.picks, n).map(row => row.join(' ')).join('\n'))}</p></div>
        </div>${exerciseMaterial(exercise(attempt.picks, n), n)}</div></details>`;
    }).join('');
    return `<section class="variant-wrap">
      <p class="exam-subject">${group ? safe(attempt.participant) : training ? 'Тренировка' : 'Самостоятельный пробник'}</p>
      <h1>${training ? 'Результат варианта' : 'Результат пробника'}</h1>
      <div class="variant-score">
        <div class="variant-ring" style="--score:${test}%"><b>${test}<small>/100</small></b></div>
        <div><h2>Тестовые баллы — ${test} из 100</h2>
          <p>Первичные баллы — ${primary} из ${maxPrimaryScore}</p>
          <p>${test >= passingScore ? 'Порог достигнут' : 'Порог не достигнут'} (минимум — ${passingScore} из 100)</p>
          <p>Верно — ${counts.right}, частично — ${counts.partial}, с ошибкой — ${counts.wrong}, пропущено — ${counts.skip}</p>
        </div>
      </div>
      <div class="variant-review-head"><h2>Проверка ответов</h2>
        ${group ? '<button class="variant-primary" type="button" data-report>Скачать результат для преподавателя</button>' :
          `<button class="variant-secondary" type="button" data-new>${training ? 'Новый вариант' : 'Новый пробник'}</button>`}
      </div>
      ${group ? `<p class="variant-note">Передайте скачанный файл преподавателю.</p><ul class="variant-marks">${rows}</ul>` : rows}
    </section>`;
  }

  function setup() {
    const picks = randomPicks();
    const options = taskNumbers().filter(n => n !== 20 && n !== 21).map(n =>
      `<label class="variant-choice"><span>№ ${n === 19 ? '19–21' : n}</span><select name="task-${n}" aria-label="Задание № ${n === 19 ? '19–21' : n}">
        ${topicExercises(n).map((item, i) => `<option value="${i}" ${picks[n - 1] === i ? 'selected' : ''}>
          ${i + 1}. ${safe(item.source)}${item.archiveTopic ? ' · ' + safe(item.archiveTopic) : ''}</option>`).join('')}
      </select></label>`
    ).join('');
    return `<section class="variant-wrap variant-intro">
      <p class="exam-subject">Для преподавателя</p><h1>Пробник для группы</h1>
      <p class="variant-note">Все участники по одной ссылке получат одинаковый вариант из банка «Сборки».</p>
      <form class="variant-form" data-setup>
        <label>Длительность, минут <input type="number" name="minutes" min="1" max="999" value="${duration}" required></label>
        <details class="variant-config"><summary>Выбрать задания варианта</summary><div>${options}</div></details>
        <button class="variant-primary" type="submit">Создать ссылку ${icon('arrow')}</button>
      </form></section>`;
  }

  function collected(group) {
    return readLocal(reportsKey(group)) ?? [];
  }

  function groupPanel(group) {
    const rows = collected(group).map(report => {
      const { primary, test } = grade(group.picks, report.answers);
      return `<tr><th scope="row">${safe(report.participant)}</th><td>${primary} / ${maxPrimaryScore}</td><td>${test} / 100</td></tr>`;
    }).join('');
    const link = new URL(url({ group }), location.href).href;
    return `<section class="variant-wrap variant-intro">
      <p class="exam-subject">Для преподавателя</p><h1>Пробник для группы</h1>
      <div class="variant-facts"><span><strong>${numberOfTasks()}</strong> заданий</span><span><strong>${group.minutes}</strong> минут</span></div>
      <div class="variant-share">
        <label for="variant-link">Ссылка для учеников</label>
        <input id="variant-link" value="${safe(link)}" readonly>
        <button class="variant-primary" type="button" data-copy>Скопировать ссылку</button>
        <p data-copy-status class="variant-note" role="status"></p>
        <p class="variant-note">Сохраните адрес этой страницы, чтобы позже открыть результаты группы.</p>
      </div>
      <div class="variant-review-head"><h2>Результаты группы</h2>
        ${rows ? '<button class="variant-secondary" type="button" data-csv>Скачать таблицу CSV</button>' : ''}
      </div>
      <p class="variant-note">После сдачи ученики могут скачать файлы результатов. Загрузите эти файлы сюда. Таблица сохраняется в этом браузере.</p>
      <form class="variant-form" data-import><label>Файлы результатов (.json) <input name="reports" type="file" accept=".json,application/json" multiple required></label>
        <button class="variant-secondary" type="submit">Импортировать</button></form>
      <p class="variant-note" data-import-status role="status"></p>
      ${rows ? `<div class="variant-table"><table><thead><tr><th scope="col">Участник</th><th scope="col">Первичные</th><th scope="col">Тестовые</th></tr></thead><tbody>${rows}</tbody></table></div>` : ''}
      <div class="variant-actions"><a class="variant-secondary" href="${setupUrl()}">Создать другой пробник</a></div>
    </section>`;
  }

  function resultFile(group, attempt) {
    const { id, participant, answers } = attempt;
    return { version: 1, code: group.code, id, participant, answers };
  }

  function validReport(report, group) {
    return report?.version === 1 && report.code === group.code && typeof report.id === 'string' &&
      /^[0-9a-f]{12}$/.test(report.id) && typeof report.participant === 'string' &&
      Boolean(report.participant.trim()) && report.participant.length <= 80 && validAnswers(report.answers, group.picks);
  }

  function download(name, type, text) {
    const objectUrl = URL.createObjectURL(new Blob([text], { type }));
    const anchor = Object.assign(document.createElement('a'), { href: objectUrl, download: name });
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
  }

  function exportCsv(group) {
    const cell = value => {
      const text = String(value);
      const escaped = /^[\s]*[=+@-]|^[\t\r\n]/u.test(text) ? "'" + text : text;
      return `"${escaped.replaceAll('"', '""')}"`;
    };
    const header = ['Участник', 'Первичные баллы', 'Тестовые баллы', ...taskNumbers().map(n => `№ ${n}`)];
    const rows = collected(group).map(report => {
      const { marks, primary, test } = grade(group.picks, report.answers);
      return [report.participant, primary, test, ...marks.map(mark => mark.points)];
    });
    download('kege-group.csv', 'text/csv;charset=utf-8', '\ufeff' + [header, ...rows].map(row => row.map(cell).join(';')).join('\r\n'));
  }

  function expired(attempt) {
    return attempt.deadline !== null && attempt.deadline <= Date.now();
  }

  function finish(mode, attempt, now = Date.now()) {
    if (!attempt.endedAt) {
      attempt.endedAt = attempt.deadline === null ? now : Math.min(now, attempt.deadline);
      saveAttempt(mode, attempt);
    }
  }

  function routeData(route) {
    const { setupCode, code, training, part } = routePattern.exec(route).groups;
    const organizer = route === base + '/setup' || Boolean(setupCode);
    const group = code || setupCode ? readGroup(code ?? setupCode) : null;
    return { organizer, group, training: Boolean(training), invalid: Boolean((code || setupCode) && !group), part };
  }

  function page(route) {
    const mode = routeData(route);
    const { organizer, group, training, invalid, part } = mode;
    const title = organizer ? 'Пробник для группы' : training ? 'Тренировочный вариант' : 'Станция КЕГЭ';
    const breadcrumbs = crumb([['ЕГЭ', '#/ege'], [title]]);
    if (invalid) {
      return { title, html: breadcrumbs + '<h1>Вариант недоступен</h1><p>Проверьте ссылку или попросите преподавателя прислать новую.</p>' };
    }
    if (organizer) return { title, html: breadcrumbs + (group ? groupPanel(group) : setup()) };

    let attempt = loadAttempt(mode);
    if (!attempt && training) {
      attempt = createAttempt(mode);
      saveAttempt(mode, attempt);
    }
    if (!attempt) return { title, html: breadcrumbs + startPage(group) };
    if (expired(attempt)) finish(mode, attempt);
    if (!attempt.endedAt && part && part !== 'result') {
      attempt.current = Number(part);
      saveAttempt(mode, attempt);
    }
    const canonical = url(mode, attempt.endedAt ? 'result' : attempt.current);
    if (canonical !== location.hash) history.replaceState(null, '', canonical);
    return { title, html: breadcrumbs + (attempt.endedAt ? result(mode, attempt) : question(mode, attempt)) };
  }

  function bindGroupPanel(root, group, rerender) {
    const link = root.querySelector('#variant-link');
    root.querySelector('[data-copy]').addEventListener('click', async () => {
      const status = root.querySelector('[data-copy-status]');
      try {
        await navigator.clipboard.writeText(link.value);
        status.textContent = 'Ссылка скопирована.';
      } catch {
        link.select();
        status.textContent = 'Ссылка выделена. Скопируйте её вручную.';
      }
    });
    root.querySelector('[data-import]').addEventListener('submit', async event => {
      event.preventDefault();
      const files = Array.from(event.currentTarget.elements.reports.files);
      const incoming = [];
      for (const file of files) {
        try {
          if (file.size > 256_000) continue;
          const report = JSON.parse(await file.text());
          if (validReport(report, group)) incoming.push(report);
        } catch { /* An unreadable file is counted as rejected. */ }
      }
      const reports = new Map(collected(group).map(report => [report.id, report]));
      incoming.forEach(report => reports.set(report.id, report));
      const saved = writeLocal(reportsKey(group), Array.from(reports.values()));
      if (location.hash !== setupUrl(group.code)) return;
      rerender();
      root.querySelector('[data-import-status]').textContent =
        `Принято файлов: ${incoming.length} из ${files.length}. Участников в таблице: ${reports.size}.` +
        (saved ? '' : ' Хранилище браузера недоступно. Скачайте таблицу перед закрытием страницы.');
    });
    root.querySelector('[data-csv]')?.addEventListener('click', () => exportCsv(group));
  }

  function bindStation(root, mode, rerender) {
    const clock = root.querySelector('[data-time]');
    const step = Number(root.querySelector('.variant-navigator [aria-current]').dataset.number);
    const inputs = Array.from(root.querySelectorAll('[data-cell]'));
    const progress = root.querySelector('[data-progress]');
    const saveStatus = root.querySelector('[data-save-status]');
    const gotoResult = () => { location.hash = url(mode, 'result'); };
    const latest = () => {
      const attempt = loadAttempt(mode);
      if (!attempt) { rerender(); return null; }
      if (!attempt.endedAt && expired(attempt)) finish(mode, attempt);
      if (attempt.endedAt) { gotoResult(); return null; }
      return attempt;
    };

    function syncProgress(attempt) {
      progress.textContent = `Заполнено ${answeredCount(attempt)} из ${numberOfTasks()}`;
      root.querySelectorAll('[data-number]').forEach((link, i) => {
        const filled = attempt.answers[i].some(value => value.trim());
        link.classList.toggle('filled', filled);
        link.setAttribute('aria-label', `Задание ${i + 1}. ${topics[i]}${filled ? '. Есть ответ' : ''}`);
      });
    }

    function saveFields(changes) {
      const attempt = latest();
      if (!attempt) return;
      attempt.current = step;
      for (const [index, value] of changes) attempt.answers[step - 1][index] = value;
      const saved = saveAttempt(mode, attempt);
      saveStatus.textContent = saved ? 'Ответ сохранён.' : 'Хранилище браузера недоступно. Ответ сохранён до закрытия страницы.';
      syncProgress(attempt);
    }

    inputs.forEach((input, i) => {
      input.addEventListener('input', () => saveFields([[i, input.value]]));
      input.addEventListener('paste', event => {
        const text = event.clipboardData.getData('text/plain').trim();
        const words = text.split(/\s+/u);
        if (inputs.length === 1 || words.length < 2 || words.length > inputs.length - i) return;
        event.preventDefault();
        const changes = words.map((word, offset) => {
          inputs[i + offset].value = word;
          return [i + offset, word];
        });
        saveFields(changes);
      });
    });

    root.querySelector('[data-finish]').addEventListener('click', () => {
      const attempt = latest();
      if (!attempt) return;
      const skipped = numberOfTasks() - answeredCount(attempt);
      const action = mode.training ? 'Завершить вариант?' : 'Сдать работу?';
      const message = skipped ? `Без ответа: ${skipped} из ${numberOfTasks()}. ${action}` : action;
      if ((mode.training && !skipped) || window.confirm(message)) {
        const current = loadAttempt(mode);
        if (current) finish(mode, current);
        gotoResult();
      }
    });
    const tick = () => {
      const attempt = latest();
      if (!attempt) { unmount(); return; }
      const remaining = attempt.deadline - Date.now();
      clock.textContent = timeText(remaining);
      clock.dateTime = `PT${Math.max(0, Math.ceil(remaining / 1000))}S`;
      clock.classList.toggle('variant-clock-low', remaining <= 5 * minute);
    };
    const attempt = latest();
    if (attempt) {
      syncProgress(attempt);
      if (clock) {
        activeTimer = setInterval(tick, 1000);
        tick();
      }
    }
  }

  function mount(root, rerender) {
    const mode = routeData(location.hash.slice(1));
    const { organizer, group, training, invalid } = mode;
    if (invalid) return;
    if (organizer) {
      if (group) {
        bindGroupPanel(root, group, rerender);
      } else {
        root.querySelector('[data-setup]').addEventListener('submit', event => {
          event.preventDefault();
          const fields = new FormData(event.currentTarget);
          const picks = taskNumbers().map(n => Number(fields.get('task-' + (isGame(n) ? 19 : n))));
          location.hash = setupUrl(groupCode(Number(fields.get('minutes')), picks));
        });
      }
      return;
    }

    const start = root.querySelector('[data-start]');
    if (start) {
      start.addEventListener('submit', event => {
        event.preventDefault();
        const participant = group ? start.elements.participant.value.trim() : '';
        if (group && !participant) { start.elements.participant.focus(); return; }
        if (!loadAttempt(mode)) saveAttempt(mode, createAttempt(mode, participant));
        if (location.hash === url(mode, 1)) rerender();
        else location.hash = url(mode, 1);
      });
    } else if (root.querySelector('[data-finish]')) {
      bindStation(root, mode, rerender);
    } else if (group) {
      root.querySelector('[data-report]').addEventListener('click', () => {
        const attempt = loadAttempt(mode);
        if (attempt?.endedAt) download(`kege-${attempt.id}.json`, 'application/json', JSON.stringify(resultFile(group, attempt)));
      });
    } else {
      root.querySelector('[data-new]').addEventListener('click', () => {
        if (training) {
          saveAttempt(mode, createAttempt(mode));
          location.hash = url(mode, 1);
        } else {
          writeLocal(attemptKey(mode), null);
          location.hash = url(mode);
        }
      });
    }
  }

  function unmount() {
    clearInterval(activeTimer);
    activeTimer = undefined;
  }

  return { matches: route => routePattern.test(route), launcher, page, mount, unmount };
})();
