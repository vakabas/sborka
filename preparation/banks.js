'use strict';

const preparation = (() => {
  const banks = [
    { title: 'ЕГЭ', grade: '11', path: '/ege', description: 'Задания по номерам и тренировочный вариант' },
    { title: 'ОГЭ', grade: '9', path: '/oge', file: 'oge', description: 'Задания по номерам' },
    { title: 'ВПР за 7 класс', grade: '7', path: '/vpr/7', file: 'vpr-7', description: 'Задания по темам и тренировочные работы' },
    { title: 'ВПР за 8 класс', grade: '8', path: '/vpr/8', file: 'vpr-8', description: 'Задания по темам и тренировочные работы' }
  ];
  const landing = '/preparation';
  const catalogCrumb = ['Подготовка', `#${landing}`];
  const requests = new Map();

  function routeBank(route) {
    return banks.find(bank => bank.file && (route === bank.path || route.startsWith(`${bank.path}/`)));
  }

  function portal(path, title, description, color = 'blue') {
    return `<a class="portal" href="#${safe(path)}"><span class="tile ${color}">${icon('book')}</span>
      <span><strong>${safe(title)}</strong>${description ? `<small>${safe(description)}</small>` : ''}</span></a>`;
  }

  function gradeLink(grade) {
    const bank = banks.find(entry => entry.file && entry.grade === grade);
    return bank ? `<div class="preparation-class-link">${portal(bank.path, `Подготовка к ${bank.title}`)}</div>` : '';
  }

  function page(route) {
    const bank = routeBank(route);
    if (!bank) {
      return {
        title: 'Подготовка',
        html: `${crumb([['Подготовка']])}<h1>Подготовка по информатике</h1>
          <div class="portals">${banks.map(item => portal(item.path, item.title, item.description, item.file ? 'blue' : 'peach')).join('')}</div>`
      };
    }
    return {
      title: bank.title,
      html: `<div data-preparation-bank aria-busy="true">${crumb([catalogCrumb, [bank.title]])}
        <h1>${bank.title}</h1><p class="empty" role="status">Загружаем банк заданий…</p></div>`
    };
  }

  function load(bank) {
    if (!requests.has(bank.file)) {
      const request = fetch(`preparation/${bank.file}.json${bank.file === "oge" ? "?v=2" : ""}`).then(response => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.json();
      }).catch(error => {
        requests.delete(bank.file);
        throw error;
      });
      requests.set(bank.file, request);
    }
    return requests.get(bank.file);
  }

  function empty(message) {
    return `<p class="empty">${message}</p>`;
  }

  function bankPage(bank, data, showVariants) {
    const { path, title, file } = bank;
    if (file === 'oge' && !showVariants && data.sections.length) {
      const numbers = data.sections.map(section => `<a class="exam" href="#${path}/sections/${section.id}">
        <b>${safe(section.number.padStart(2, '0'))}</b><span class="exam-label"><span class="exam-name">${safe(section.title)}</span>
        <small class="exam-count">${exerciseCountLabel(section.taskIds.length, false)}</small></span>${icon('arrow')}</a>`).join('');
      return `${crumb([catalogCrumb, [title]])}<h1>Задания ОГЭ</h1><div class="exam-grid preparation-number-grid">${numbers}</div>`;
    }
    const list = showVariants ? data.variants : data.sections;
    const mode = file === 'oge' ? 'По номерам' : 'По темам';
    const tab = (href, label, active) => `<a href="#${href}"${active ? ' aria-current="page"' : ''}>${label}</a>`;
    const cards = list.map(item => {
      const url = `${path}/${showVariants ? 'variants' : 'sections'}/${item.id}`;
      const count = showVariants ? item.items.length : item.taskIds.length;
      return portal(url, item.title, exerciseCountLabel(count, false));
    }).join('');
    const emptyText = showVariants ? 'Тренировочных вариантов пока нет.' : 'Заданий пока нет.';
    return `${crumb([catalogCrumb, [title]])}<h1>${title}</h1>
      <nav class="preparation-tabs" aria-label="Режим подготовки">
        ${tab(path, mode, !showVariants)}${tab(`${path}/variants`, 'Варианты', showVariants)}
      </nav>${cards ? `<div class="portals">${cards}</div>` : empty(emptyText)}`;
  }

  function sectionPage(bank, data, section) {
    const tasks = section.taskIds.map(id => portal(`${bank.path}/tasks/${id}`, data.tasks[id].title)).join('');
    return `${crumb([catalogCrumb, [bank.title, `#${bank.path}`], [safe(section.title)]])}
      <h1>${safe(section.title)}</h1>${tasks ? `<div class="portals">${tasks}</div>` : empty('Заданий пока нет.')}`;
  }

  function answerDetails(answer, hide) {
    if (answer.type === 'short') {
      return `<details class="exercise-answer"${hide ? ' hidden' : ''}>
        <summary>Показать ответ</summary><p class="answer-value">${safe(answer.accepted[0])}</p></details>`;
    }
    if (answer.type !== 'manual') return '';
    return `<details class="exercise-answer"${hide ? ' hidden' : ''}>
      <summary>Критерии самопроверки</summary><div class="exercise-content">${answer.criteria}</div></details>`;
  }

  function taskCard(bank, task, { inputId, label, inVariant = false }) {
    const { answer } = task;
    const attachments = (task.files ?? []).map(({ name, path }) => {
      const attributes = path.startsWith('https://') ? 'target="_blank" rel="noopener"' : `download="${safe(name)}"`;
      return `<a class="exercise-download" href="${safe(path)}" ${attributes}>${icon('download')}<span>${safe(name)}</span></a>`;
    }).join('');
    const answerField = answer.type === 'short' ? `<div class="preparation-answer">
      <label for="${inputId}">Ответ</label><input id="${inputId}" name="${inputId}" autocomplete="off">
      <output for="${inputId}"></output></div>` : '';
    return `<article class="exercise-card">
      <h2>${safe(label)}</h2>${task.source ? `<p class="exercise-meta">${safe(task.source)}</p>` : ''}
      <div class="exercise-content">${task.body}</div>
      ${attachments ? `<div class="exercise-files" aria-label="Вложения к заданию">${attachments}</div>` : ''}
      ${answerField}${bank.file === 'oge' ? '' : answerDetails(answer, inVariant)}</article>`;
  }

  function ogeNavigation(bank, data, section, id) {
    const index = section.taskIds.indexOf(id);
    const url = taskId => `#${bank.path}/tasks/${taskId}`;
    const step = (taskId, direction, label) => taskId ?
      `<a class="exercise-step ${direction}" href="${url(taskId)}" aria-label="${label}">${icon('arrow')}</a>` : '';
    const choices = section.taskIds.map((taskId, position) => {
      const { source } = data.tasks[taskId];
      const label = safe(source ? `Задача ${position + 1} — ${source}` : `Задача ${position + 1}`);
      return `<a href="${url(taskId)}" aria-label="${label}"${source ? ` title="${safe(source)}"` : ''}${position === index ? ' aria-current="page"' : ''}>${position + 1}</a>`;
    }).join('');
    const controls = `<div class="exercise-controls">
      <details class="exercise-selector"><summary>Задача ${index + 1} из ${section.taskIds.length}</summary>
      <div class="exercise-index" aria-label="Выбор задачи">${choices}</div></details>
      <div class="exercise-steps" aria-label="Соседние задачи">
        ${step(section.taskIds[index - 1], 'previous', 'Предыдущая задача')}
        ${step(section.taskIds[index + 1], 'next', 'Следующая задача')}
      </div></div>`;
    const sectionIndex = data.sections.indexOf(section);
    const numberLink = (neighbor, direction) => {
      if (!neighbor) return '';
      const label = `Задание № ${safe(neighbor.number)}`;
      return `<a class="${direction}" href="#${bank.path}/sections/${neighbor.id}">
        ${direction === 'previous' ? `${icon('arrow')} ${label}` : `${label} ${icon('arrow')}`}</a>`;
    };
    const pager = `<nav class="exam-pager" aria-label="Соседние номера ОГЭ">
      ${numberLink(data.sections[sectionIndex - 1], 'previous')}${numberLink(data.sections[sectionIndex + 1], 'next')}</nav>`;
    return { controls, pager };
  }

  function taskPage(bank, data, id) {
    const task = data.tasks[id];
    const section = data.sections.find(item => item.taskIds.includes(id));
    const trail = [catalogCrumb, [bank.title, `#${bank.path}`]];
    const isOgeTask = bank.file === 'oge' && section;
    if (section && !isOgeTask) trail.push([safe(section.title), `#${bank.path}/sections/${section.id}`]);
    const card = taskCard(bank, task, { inputId: 'practice-answer', label: 'Условие' });
    const content = task.answer.type === 'short' ? `<form data-task="${id}">${card}
      <button class="preparation-button" type="submit">Проверить ответ</button></form>` : card;
    if (isOgeTask) {
      const label = `Задание № ${safe(section.number)}`;
      const mark = task.starred ? '*' : '';
      const { controls, pager } = ogeNavigation(bank, data, section, id);
      return `${crumb([...trail, [label]])}<div class="exam-task">
        <div class="exam-task-heading"><p class="exam-subject">${label}${mark}</p><h1>${safe(section.title)}</h1></div>
        ${controls}${content}${pager}</div>`;
    }
    return `${crumb([...trail, [safe(task.title)]])}<div class="exam-task"><h1>${safe(task.title)}</h1>${content}</div>`;
  }

  function variantPage(bank, data, variant) {
    const cards = variant.items.map(({ taskId, number }, index) => taskCard(bank, data.tasks[taskId], {
      inputId: `answer-${index}`, label: `Задание № ${number ?? index + 1}`, inVariant: true
    })).join('');
    return `${crumb([catalogCrumb, [bank.title, `#${bank.path}`], ['Варианты', `#${bank.path}/variants`], [safe(variant.title)]])}
      <div class="exam-task"><h1>${safe(variant.title)}</h1><form class="preparation-variant" data-variant="${variant.id}">
      ${cards}<button class="preparation-button" type="submit">Проверить вариант</button>
      <p class="preparation-result" role="status" tabindex="-1"></p></form></div>`;
  }

  function view(bank, data, route) {
    const suffix = route.slice(bank.path.length);
    if (!suffix || suffix === '/variants') return bankPage(bank, data, Boolean(suffix));
    const match = /^\/(sections|tasks|variants)\/([a-z0-9-]+)$/.exec(suffix);
    if (match) {
      const [, collection, id] = match;
      if (collection === 'tasks' && Object.hasOwn(data.tasks, id)) return taskPage(bank, data, id);
      if (collection === 'sections') {
        const section = data.sections.find(item => item.id === id);
        if (section) {
          if (bank.file === 'oge' && section.taskIds.length) return taskPage(bank, data, section.taskIds[0]);
          return sectionPage(bank, data, section);
        }
      }
      if (collection === 'variants') {
        const variant = data.variants.find(item => item.id === id);
        if (variant) return variantPage(bank, data, variant);
      }
    }
    return `${crumb([catalogCrumb, [bank.title, `#${bank.path}`]])}<h1>Страница не найдена</h1>
      <a class="return" href="#${bank.path}">Вернуться к банку</a>`;
  }

  function normalize(value, ignoreCase) {
    const trimmed = value.trim().replace(/\s+/gu, ' ');
    return ignoreCase ? trimmed.toLocaleLowerCase('ru') : trimmed;
  }

  async function matchesOge(value, id, hashes) {
    const encoder = new TextEncoder();
    const key = await crypto.subtle.importKey('raw', encoder.encode(value), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits({
      name: 'PBKDF2', hash: 'SHA-256', iterations: 100000, salt: encoder.encode('oge:' + id)
    }, key, 256);
    const digest = Array.from(new Uint8Array(bits), byte => byte.toString(16).padStart(2, '0')).join('');
    return hashes.includes(digest);
  }

  async function check(input, answer, id) {
    const value = normalize(input.value, answer.ignoreCase);
    const correct = value !== '' && (answer.hashes
      ? await matchesOge(value, id, answer.hashes)
      : answer.accepted.some(expected => normalize(expected, answer.ignoreCase) === value));
    if (normalize(input.value, answer.ignoreCase) !== value) return false;
    input.parentElement.querySelector('output').textContent = correct ? 'Верно' : value ? 'Неверно' : 'Ответ пропущен';
    return correct;
  }

  function bind(bank, target, data) {
    const form = target.querySelector('form');
    if (!form) return;
    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (form.dataset.task) {
        const input = form.elements.namedItem('practice-answer');
        try {
          await check(input, data.tasks[form.dataset.task].answer, form.dataset.task);
        } catch {
          input.parentElement.querySelector('output').textContent = 'Проверка недоступна. Откройте сайт по HTTPS.';
        }
        return;
      }
      const variant = data.variants.find(item => item.id === form.dataset.variant);
      let scored = 0;
      let maximum = 0;
      let manual = 0;
      for (const [index, { taskId, points = 1 }] of variant.items.entries()) {
        const { answer } = data.tasks[taskId];
        if (answer.type === 'short') {
          maximum += points;
          if (await check(form.elements.namedItem(`answer-${index}`), answer, taskId)) scored += points;
        } else {
          manual++;
        }
      }
      form.querySelectorAll('.exercise-answer').forEach(details => { details.hidden = false; });
      const result = form.querySelector('.preparation-result');
      const scoreText = maximum ? `Автоматическая проверка: ${scored} из ${maximum} баллов.` : '';
      result.textContent = [scoreText, manual ? `Задания для самопроверки: ${manual}. ${bank.file === 'oge' ? 'Покажите работу учителю.' : 'Сверьтесь с критериями.'}` : ''].filter(Boolean).join(' ');
      result.focus();
    });
  }

  async function mount(root, route) {
    const bank = routeBank(route);
    if (!bank) return;
    const target = root.querySelector('[data-preparation-bank]');
    try {
      const data = await load(bank);
      if (!root.contains(target)) return;
      target.innerHTML = view(bank, data, route);
      bind(bank, target, data);
      const title = target.querySelector('h1').textContent;
      document.title = `${title} — Сборка`;
    } catch (error) {
      if (!root.contains(target)) return;
      target.innerHTML = `${crumb([catalogCrumb, [bank.title]])}<h1>${bank.title}</h1>
        ${empty('Банк заданий не удалось загрузить.')}<button class="preparation-button" type="button">Повторить загрузку</button>`;
      target.querySelector('button').addEventListener('click', event => {
        event.currentTarget.disabled = true;
        target.setAttribute('aria-busy', 'true');
        mount(root, route);
      });
    } finally {
      target.removeAttribute('aria-busy');
    }
  }

  return { matches: route => route === landing || Boolean(routeBank(route)), page, mount, gradeLink };
})();
