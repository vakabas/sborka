function practiceParts(items) {
  return `<ol class="bank-parts">${items.map(item => `<li>${item}</li>`).join('')}</ol>`;
}

function createPracticeBank({route, topic, grade, sections}) {
  const gradeLabel = `${grade} класс`;
  const trail = [[gradeLabel, `#/class/${grade}`]];

  function page(path) {
    const overview = path === route;
    const navigation = classTopics.practiceNavigation(grade, `#${route}`, overview ? 'page' : 'location');
    if (overview) {
      const cards = Object.entries(sections).map(([key, {title, tasks, iconName = 'book'}]) =>
        `<a class="portal" href="#${route}/${key}/1"><span class="tile blue">${icon(iconName)}</span>
          <span><strong>${safe(title)}</strong><small>${exerciseCountLabel(Object.keys(tasks).length, false)}</small></span></a>`
      ).join('');
      return {
        title: `Практика — ${topic}`,
        html: `${crumb([...trail, ['Практика']])}
          <div class="bank-page bank-overview"><h1>${safe(topic)}</h1>
            ${navigation}<div class="portals bank-sections">${cards}</div>
          </div>`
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
        ${navigation}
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
