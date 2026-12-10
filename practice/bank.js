function createPracticeBank({route, topic, grade, sections, source}) {
  const gradeLabel = `${grade} класс`;
  const trail = [[gradeLabel, `#/class/${grade}`]];

  function page(path) {
    if (path === route) {
      const cards = Object.entries(sections).map(([key, {title, tasks, iconName = 'book'}]) =>
        `<a class="portal" href="#${route}/${key}/1"><span class="tile blue">${icon(iconName)}</span>
          <span><strong>${safe(title)}</strong><small>${exerciseCountLabel(Object.keys(tasks).length, false)}</small></span></a>`
      ).join('');
      const attribution = source
        ? `<p class="bank-source"><a href="${safe(source.url)}">${safe(source.label)}</a></p>`
        : '';
      return {
        title: `Практика — ${topic}`,
        html: `${crumb([...trail, ['Практика']])}<h1>${safe(topic)}</h1><div class="portals bank-sections">${cards}</div>${attribution}`
      };
    }

    const [key, number] = path.slice(route.length + 1).split('/');
    const {title, tasks} = sections[key];
    const choices = Object.keys(tasks).map(id =>
      `<a href="#${route}/${key}/${id}" aria-label="Задача № ${id}"${number === id ? ' aria-current="page"' : ''}>${id}</a>`
    ).join('');
    const label = `Задача № ${number}`;
    return {title: `${title} — ${label}`, html: `
      ${crumb([...trail, [safe(topic), '#' + route], [safe(title)]])}
      <div class="bank-page"><h1>${safe(title)}</h1>
        <nav class="exercise-index bank-index" aria-label="Номера задач">${choices}</nav>
        <article class="exercise-card"><h2>${label}</h2><div class="exercise-content">${tasks[number]}</div></article>
      </div>`};
  }

  function matches(path) {
    if (path === route) return true;
    if (!path.startsWith(route + '/')) return false;
    const parts = path.slice(route.length + 1).split('/');
    return parts.length === 2 && Object.hasOwn(sections, parts[0]) && Object.hasOwn(sections[parts[0]].tasks, parts[1]);
  }

  return {matches, page};
}
