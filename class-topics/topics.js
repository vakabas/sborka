const classTopics = (() => {
  const sections = {
    practice: {label: 'Практика', empty: 'Задачи для практики пока не добавлены.', iconName: 'book', field: 'practiceTasks'},
    questions: {label: 'Вопросы и задания', empty: 'Вопросы и задания пока не добавлены.'},
    reports: {label: 'Сообщения', empty: 'Темы для коротких сообщений пока не добавлены.'}
  };
  let slideSession;

  function sectionHref(grade, topic, section) {
    return (section === 'practice' && topic.practice) || `#/class/${grade}/${section}/${topic.id}`;
  }

  function links(grade, topic, current, currentValue) {
    const items = Object.entries(sections).map(([id, {label, iconName = id}]) => ({
      id, label, iconName, href: sectionHref(grade, topic, id)
    }));
    if (topic.slides) {
      items.unshift({
        id: 'slides', label: 'Презентация', iconName: 'presentation',
        href: topic.slidesPdf ? sectionHref(grade, topic, 'slides') : topic.slides,
        external: !topic.slidesPdf
      });
    }
    return items.map(({id, label, iconName, href, external}) =>
      `<a class="topic-link topic-link--${id}" href="${safe(href)}"
        aria-label="${safe(`${label} — ${topic.title}`)}"${id === current ? ` aria-current="${currentValue}"` : ''}${external ? ' target="_blank" rel="noopener noreferrer"' : ''}>
        <span class="topic-icon">${icon(iconName)}</span><span>${label}</span>
      </a>`
    ).join('');
  }

  function navigation(grade, topic, current, currentValue = 'page') {
    return `<nav class="topic-links" aria-label="Материалы по теме">${links(grade, topic, current, currentValue)}</nav>`;
  }

  function practiceNavigation(grade, href, currentValue) {
    const topic = classMaterials[grade]?.find(topic => sectionHref(grade, topic, 'practice') === href);
    return topic ? navigation(grade, topic, 'practice', currentValue) : '';
  }

  function catalog(grade) {
    const cards = classMaterials[grade].map(topic => `
      <article class="topic-card">
        <h3>${safe(topic.title)}</h3>
        <div class="topic-links">${links(grade, topic)}</div>
      </article>`).join('');
    return `<section class="shelf">
      <h2>Темы</h2>
      <div class="topic-list">${cards || '<p class="empty">Темы пока не добавлены.</p>'}</div>
    </section>`;
  }

  function entryList(entries, tag, lettered) {
    return `<${tag} class="topic-entries${lettered ? ' topic-entries--lettered' : ''}">${entries.map(entry => `<li>${safe(entry)}</li>`).join('')}</${tag}>`;
  }

  function page(route) {
    const match = /^\/class\/(7|8|9|10|11)\/(practice|questions|reports|slides)\/([a-z0-9-]+)$/.exec(route);
    if (!match) return null;

    const [, grade, section, topicId] = match;
    const topic = classMaterials[grade].find(({id}) => id === topicId);
    if (!topic) return null;
    if (section === 'slides') return topic.slidesPdf ? slidesPage(grade, topic) : null;

    const {label, empty, iconName = section, field = section} = sections[section];
    const entries = topic[field] ?? [];
    const groups = topic.groups?.[section];
    const lettered = section === 'reports' && topic.letteredReports;
    const tag = section === 'reports' && !lettered ? 'ul' : 'ol';
    let content = entries.length ? entryList(entries, tag, lettered) : `<p class="empty">${empty}</p>`;
    if (groups?.length) {
      content = `<div class="topic-entry-groups">${groups.map(({title, items}) =>
        `<section><h3>${safe(title)}</h3>${entryList(items, tag, lettered)}</section>`
      ).join('')}</div>`;
    }
    return {
      title: `${label} — ${topic.title}, ${grade} класс`,
      html: `${crumb([[`${grade} класс`, `#/class/${grade}`], [label]])}
        <div class="topic-page">
          <h1>${safe(topic.title)}</h1>
          ${navigation(grade, topic, section)}
          <section class="shelf"><h2><span class="topic-icon topic-link--${section}">${icon(iconName)}</span>${label}</h2>${content}</section>
        </div>`
    };
  }

  function slidesPage(grade, topic) {
    const title = `${topic.title}, ${grade} класс`;
    return {
      title: `Презентация — ${title}`,
      html: `${crumb([[`${grade} класс`, `#/class/${grade}`], ['Презентация']])}
        <div class="slides-page">
          <h1>${safe(topic.title)}</h1>
          ${navigation(grade, topic, 'slides')}
          <section class="slides-viewer" data-slides-pdf="${safe(topic.slidesPdf)}" aria-label="${safe(`Слайды — ${title}`)}">
            <div class="slides-toolbar">
              <form class="slides-tools" aria-label="Номер слайда">
                <button type="button" data-action="previous" aria-label="Предыдущий слайд" disabled>←</button>
                <input type="text" inputmode="numeric" enterkeyhint="go" pattern="[0-9]*" aria-label="Номер слайда" value="1" disabled>
                <span data-slide-count></span>
                <button type="button" data-action="next" aria-label="Следующий слайд" disabled>→</button>
              </form>
              <div class="slides-tools" role="group" aria-label="Масштаб">
                <button type="button" data-action="out" aria-label="Уменьшить масштаб" disabled>−</button>
                <button type="button" data-action="in" aria-label="Увеличить масштаб" disabled>+</button>
                <button type="button" data-action="fit" disabled>Вписать слайд</button>
              </div>
              <div class="slides-tools slides-tools-end">
                <button type="button" data-action="fullscreen" disabled>На весь экран</button>
                <a href="${safe(topic.slides)}" download>Скачать PPT</a>
              </div>
            </div>
            <div class="slides-frame">
              <div class="slides-scroll" role="region" aria-label="Слайды презентации" tabindex="0">
                <div class="pdfViewer"></div>
              </div>
              <p class="slides-status" role="status">Загрузка презентации…</p>
              <p class="slides-error" hidden>Не удалось загрузить просмотрщик. <a href="${safe(topic.slidesPdf)}" target="_blank" rel="noopener noreferrer">Открыть PDF</a></p>
            </div>
          </section>
          <dialog class="slides-dialog" aria-label="Полноэкранный просмотр слайдов"></dialog>
        </div>`
    };
  }

  function mount(root) {
    slideSession?.abort();
    slideSession = undefined;
    const viewer = root.querySelector('[data-slides-pdf]');
    if (!viewer) return;

    slideSession = new AbortController();
    const {signal} = slideSession;
    import('./slides.mjs')
      .then(({mountSlides}) => mountSlides(viewer, signal))
      .catch(error => {
        if (signal.aborted) return;
        viewer.querySelector('.slides-status').hidden = true;
        viewer.querySelector('.slides-error').hidden = false;
        console.error('Ошибка просмотра презентации', error);
      });
  }

  return {catalog, page, practiceNavigation, mount};
})();
