'use strict';

const powersTrainer = (() => {
  const format = n => n.toLocaleString('ru-RU');
  const power = n => `2<sup>${n}</sup>`;
  const equality = n => `${power(n)} = ${format(2 ** n)}`;

  function shuffle(items) {
    for (let i = items.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [items[i], items[j]] = [items[j], items[i]];
    }
    return items;
  }

  function questions(mode, max) {
    const pool = shuffle(Array.from({length: max + 1}, (_, n) => n));
    return shuffle(pool.slice(0, 10).map((n, i) => ({
      n, reverse: mode === 'exponent' || (mode === 'mixed' && i < 5)
    })));
  }

  function page() {
    return `<h1>Степени двойки</h1>
      <div class="powers">
        <section class="pow-board" aria-label="Тренировка"></section>
        <form class="pow-settings">
          <h2>Настройки раунда</h2>
          <label>Что найти
            <select name="mode">
              <option value="mixed">В обе стороны</option>
              <option value="value">Значение · 2⁷ = ?</option>
              <option value="exponent">Показатель · 128 = 2ⁿ</option>
            </select>
          </label>
          <label>Диапазон
            <select name="limit">
              <option value="10">2⁰ – 2¹⁰</option>
              <option value="16" selected>2⁰ – 2¹⁶</option>
              <option value="20">2⁰ – 2²⁰</option>
              <option value="30">2⁰ – 2³⁰</option>
            </select>
          </label>
          <button>Начать новый раунд</button>
          <p>10 заданий без таймера. Новые настройки действуют со следующего раунда.</p>
        </form>
      </div>`;
  }

  function mount(main) {
    const board = main.querySelector('.pow-board');
    const settings = main.querySelector('.pow-settings');
    let deck, results, streak, best, review;

    function start(retry = false, focus = true) {
      review = retry;
      deck = retry ? shuffle(results.filter(r => !r.ok).map(r => r.question))
        : questions(settings.elements.mode.value, Number(settings.elements.limit.value));
      results = [];
      streak = best = 0;
      showQuestion(focus);
    }

    function progress() {
      return `<div class="pow-track" aria-hidden="true">${deck.map((_, i) =>
        `<span class="${results[i] ? (results[i].ok ? 'hit' : 'miss') : i === results.length ? 'current' : ''}"></span>`
      ).join('')}</div>`;
    }

    function showQuestion(focus) {
      const question = deck[results.length];
      const {n, reverse} = question;
      const prompt = reverse ? 'Найдите показатель степени' : 'Найдите значение степени';
      const formula = reverse ? `${format(2 ** n)} = ${power('?')}` : `${power(n)} = ?`;
      board.innerHTML = `<div class="pow-status">
          <span>${review ? 'Повторение' : 'Задание'} ${results.length + 1} из ${deck.length}</span>
          <span>Подряд · <b>${streak}</b></span>
        </div>${progress()}
        <form class="pow-quiz">
          <label for="pow-answer">${prompt}<span class="pow-formula${reverse && n >= 14 ? ' long' : ''}">${formula}</span></label>
          <div class="pow-entry">
            <input id="pow-answer" inputmode="numeric" autocomplete="off" placeholder="Ответ" required maxlength="20">
            <button class="pow-primary">Проверить</button>
          </div>
          <p role="status"></p>
          <button type="button" class="pow-skip">Не знаю</button>
        </form>`;
      const form = board.querySelector('form');
      const input = form.querySelector('input');
      const feedback = form.querySelector('p');
      const skip = form.querySelector('.pow-skip');
      const submit = form.querySelector('button');
      if (focus) input.focus();

      function check(answer) {
        const ok = answer === (reverse ? n : 2 ** n);
        results.push({question, ok, answer});
        streak = ok ? streak + 1 : 0;
        best = Math.max(best, streak);
        board.querySelector('.pow-status b').textContent = streak;
        board.querySelector('.pow-track').outerHTML = progress();
        input.readOnly = true;
        skip.hidden = true;
        submit.textContent = results.length === deck.length ? 'К итогам' : 'Дальше →';
        const explanation = n === 0 ? 'Любое ненулевое число в нулевой степени равно 1.'
          : `${power(n - 1)} × 2 = ${format(2 ** (n - 1))} × 2 = ${format(2 ** n)}`;
        feedback.className = ok ? 'hit' : 'miss';
        feedback.innerHTML = `${ok ? 'Верно!' : answer === null ? 'Запомните' : 'Ошибка.'} ${equality(n)}
          ${ok ? '' : `<small>${explanation}</small>`}`;
        submit.focus();
      }

      skip.onclick = () => check(null);
      form.onsubmit = event => {
        event.preventDefault();
        if (input.readOnly) return results.length === deck.length ? finish() : showQuestion(true);
        const value = input.value.trim();
        const answer = Number(value.replace(/\s/g, ''));
        if (!/^(?:\d+|\d{1,3}(?:\s\d{3})+)$/.test(value) || answer > 2 ** 30) {
          feedback.textContent = 'Введите целое число от 0 до 1 073 741 824.';
          input.select();
          return;
        }
        check(answer);
      };
    }

    function finish() {
      const errors = results.filter(r => !r.ok);
      board.innerHTML = `<div class="pow-summary">
        <h2>${errors.length ? 'Раунд завершён' : 'Всё верно!'}</h2>
        ${progress()}
        <strong>${deck.length - errors.length} из ${deck.length}</strong>
        <p>Лучшая серия · ${best}</p>
        ${errors.length ? `<h3>Стоит повторить</h3>
          ${errors.map(({question: {n, reverse}, answer}) =>
            `<div class="pow-row"><span>${reverse ? format(2 ** n) + ' = ' + power(n) : equality(n)}</span>
              <small>${answer === null ? 'Пропуск' : 'Ваш ответ · ' + format(answer)}</small></div>`
          ).join('')}
          <button class="pow-primary" data-retry>Повторить ошибки</button>` : ''}
        <button>Ещё раунд</button></div>`;
      board.querySelectorAll('button').forEach(button => {
        button.onclick = () => start(button.hasAttribute('data-retry'));
      });
      board.querySelector('button').focus({preventScroll: true});
      board.scrollIntoView({block: 'start'});
    }

    settings.onsubmit = event => {
      event.preventDefault();
      start();
    };
    start(false, false);
  }

  return {page, mount};
})();
