const classTopics = (() => {
  const sections = {
    practice: {label: 'Практика', empty: 'Задачи для практики пока не добавлены.', iconName: 'book', field: 'practiceTasks'},
    questions: {label: 'Вопросы и задания', empty: 'Вопросы и задания пока не добавлены.'},
    reports: {label: 'Сообщения', empty: 'Темы для коротких сообщений пока не добавлены.'}
  };

  function sectionHref(grade, topic, section) {
    return (section === 'practice' && topic.practice) || `#/class/${grade}/${section}/${topic.id}`;
  }

  function links(grade, topic, current, currentValue) {
    const items = Object.entries(sections).map(([id, {label, iconName = id}]) => ({
      id, label, iconName, href: sectionHref(grade, topic, id)
    }));
    if (topic.slides) {
      items.unshift({id: 'slides', label: 'Презентация', iconName: 'presentation', href: topic.slides});
    }
    return items.map(({id, label, iconName, href}) =>
      `<a class="topic-link topic-link--${id}" href="${safe(href)}"
        aria-label="${safe(`${label} — ${topic.title}`)}"${id === current ? ` aria-current="${currentValue}"` : ''}${id === 'slides' ? ' target="_blank" rel="noopener noreferrer"' : ''}>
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

  function entryList(entries, tag) {
    return `<${tag} class="topic-entries">${entries.map(entry => `<li>${safe(entry)}</li>`).join('')}</${tag}>`;
  }

  function page(route) {
    const match = /^\/class\/(7|8|9|10|11)\/(practice|questions|reports)\/([a-z0-9-]+)$/.exec(route);
    if (!match) return null;

    const [, grade, section, topicId] = match;
    const topic = classMaterials[grade].find(({id}) => id === topicId);
    if (!topic) return null;

    const {label, empty, iconName = section, field = section} = sections[section];
    const entries = topic[field] ?? [];
    const groups = topic.groups?.[section];
    const tag = section === 'reports' ? 'ul' : 'ol';
    let content = entries.length ? entryList(entries, tag) : `<p class="empty">${empty}</p>`;
    if (groups?.length) {
      content = `<div class="topic-entry-groups">${groups.map(({title, items}) =>
        `<section><h3>${safe(title)}</h3>${entryList(items, tag)}</section>`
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

  return {catalog, page, practiceNavigation};
})();
