const classTopics = (() => {
  const sections = {
    questions: {label: 'Вопросы и задания', empty: 'Вопросы и задания пока не добавлены.'},
    reports: {label: 'Сообщения', empty: 'Темы для коротких сообщений пока не добавлены.'}
  };

  function links(grade, topic, current) {
    const items = Object.entries(sections).map(([id, {label}]) => ({
      id, label, iconName: id, href: `#/class/${grade}/${id}/${topic.id}`
    }));
    if (topic.practice) {
      items.unshift({id: 'practice', label: 'Практика', iconName: 'book', href: topic.practice});
    }
    if (topic.slides) {
      items.unshift({id: 'slides', label: 'Презентация', iconName: 'presentation', href: topic.slides});
    }
    return items.map(({id, label, iconName, href}) =>
      `<a class="topic-link topic-link--${id}" href="${safe(href)}"
        aria-label="${safe(`${label} — ${topic.title}`)}"${id === current ? ' aria-current="page"' : ''}${id === 'slides' ? ' target="_blank" rel="noopener noreferrer"' : ''}>
        <span class="topic-icon">${icon(iconName)}</span><span>${label}</span>
      </a>`
    ).join('');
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

  function page(route) {
    const match = /^\/class\/(7|8|9|10|11)\/(questions|reports)\/([a-z0-9-]+)$/.exec(route);
    if (!match) return null;

    const [, grade, section, topicId] = match;
    const topic = classMaterials[grade].find(({id}) => id === topicId);
    if (!topic) return null;

    const {label, empty} = sections[section];
    const entries = topic[section];
    const tag = section === 'questions' ? 'ol' : 'ul';
    const content = entries.length
      ? `<${tag} class="topic-entries">${entries.map(entry => `<li>${safe(entry)}</li>`).join('')}</${tag}>`
      : `<p class="empty">${empty}</p>`;
    return {
      title: `${label} — ${topic.title}, ${grade} класс`,
      html: `${crumb([[`${grade} класс`, `#/class/${grade}`], [label]])}
        <div class="topic-page">
          <h1>${safe(topic.title)}</h1>
          <nav class="topic-links" aria-label="Материалы по теме">${links(grade, topic, section)}</nav>
          <section class="shelf"><h2><span class="topic-icon topic-link--${section}">${icon(section)}</span>${label}</h2>${content}</section>
        </div>`
    };
  }

  return {catalog, page};
})();
