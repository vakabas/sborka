'use strict';

const turtleTrainer = (() => {
  const exercises = [
    {
      name: 'Прямоугольник',
      question: 'Сколько точек с целочисленными координатами лежит строго внутри прямоугольника?',
      code: 'for i in range(2):\n    forward(6)\n    left(90)\n    forward(4)\n    left(90)',
      answer: 15,
      explanation: 'Внутри фигуры 5 столбцов и 3 ряда целых точек. Всего 5 × 3 = 15.',
    },
    {
      name: 'Граница квадрата',
      question: 'Сколько точек с целочисленными координатами лежит на границе квадрата?',
      code: 'for i in range(4):\n    forward(5)\n    left(90)',
      answer: 20,
      explanation: 'На каждой стороне 6 целых точек. Каждая вершина посчитана дважды, поэтому 4 × 6 − 4 = 20.',
    },
    {
      name: 'Треугольник',
      question: 'Сколько точек с целочисленными координатами лежит строго внутри треугольника?',
      code: 'goto(6, 0)\ngoto(0, 4)\ngoto(0, 0)',
      answer: 7,
      explanation: 'На высоте 1 внутри лежат 4 целые точки, на высоте 2 лежат 2, на высоте 3 лежит 1. Всего 7.',
    },
    { name: 'Свободное рисование', code: '# Добавьте команды Черепашки\n' },
  ];

  const arity = new Map([
    ['forward', 1], ['backward', 1], ['left', 1], ['right', 1],
    ['penup', 0], ['pendown', 0], ['goto', 2],
  ]);

  function parse(code) {
    const lines = code.split(/\r?\n/).flatMap((raw, index) => {
      const line = raw.replace(/#.*/, '').trimEnd().replace(/^\s+/, indent => indent.replace(/\t/g, '    '));
      return line ? [{ indent: line.search(/\S/), text: line.trimStart(), number: index + 1 }] : [];
    });

    let position = 0;
    function block(indent, depth) {
      const commands = [];
      while (position < lines.length && lines[position].indent >= indent) {
        const { indent: actual, number, text } = lines[position++];
        if (actual !== indent) throw new Error(`Строка ${number}. Проверьте отступ.`);

        const loop = /^for\s+[a-zA-Z_]\w*\s+in\s+range\(\s*(\d+)\s*\)\s*:$/.exec(text);
        if (loop) {
          const repeat = Number(loop[1]);
          const next = lines[position];
          if (repeat > 500 || depth >= 8) throw new Error(`Строка ${number}. Слишком большой или глубоко вложенный цикл.`);
          if (!next || next.indent <= indent) throw new Error(`Строка ${number}. Добавьте команды цикла с отступом.`);
          commands.push({ repeat, commands: block(next.indent, depth + 1) });
          continue;
        }

        const call = /^(?:turtle\.)?([a-z]+)\s*\((.*)\)$/.exec(text);
        if (!call || !arity.has(call[1])) throw new Error(`Строка ${number}. Команда не поддерживается.`);
        const args = call[2].trim() ? call[2].split(',').map(arg => arg.trim()) : [];
        if (args.length !== arity.get(call[1]) || args.some(arg => !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(arg) || Math.abs(Number(arg)) > 10000)) {
          throw new Error(`Строка ${number}. Проверьте количество чисел и их значения.`);
        }
        commands.push({ name: call[1], args: args.map(Number) });
      }
      return commands;
    }
    return block(0, 0);
  }

  function trace(code) {
    const frames = [{ x: 0, y: 0, angle: 0, pen: true, line: false }];
    let remaining = 5000;
    function execute(commands) {
      for (const command of commands) {
        if (--remaining < 0) throw new Error('Слишком много шагов. Сократите программу.');
        if (command.commands) {
          for (let i = 0; i < command.repeat; i++) execute(command.commands);
          continue;
        }
        const previous = frames.at(-1);
        const next = { ...previous, line: false };
        const [first, second] = command.args;

        switch (command.name) {
          case 'forward':
          case 'backward': {
            const distance = command.name === 'forward' ? first : -first;
            next.x += distance * Math.cos(previous.angle);
            next.y += distance * Math.sin(previous.angle);
            next.line = previous.pen && distance !== 0;
            break;
          }
          case 'goto':
            next.x = first;
            next.y = second;
            next.line = previous.pen && (next.x !== previous.x || next.y !== previous.y);
            break;
          case 'left':
            next.angle += first * Math.PI / 180;
            break;
          case 'right':
            next.angle -= first * Math.PI / 180;
            break;
          case 'penup':
            next.pen = false;
            break;
          case 'pendown':
            next.pen = true;
            break;
        }
        frames.push(next);
      }
    }
    execute(parse(code));
    return frames;
  }

  function paint(canvas, frames, step) {
    const ctx = canvas.getContext('2d');
    const { width, height } = canvas;
    const xs = frames.map(({ x }) => x);
    const ys = frames.map(({ y }) => y);
    const [minX, maxX] = [Math.min(...xs), Math.max(...xs)];
    const [minY, maxY] = [Math.min(...ys), Math.max(...ys)];
    const scale = Math.min(60, (width - 72) / Math.max(1, maxX - minX), (height - 72) / Math.max(1, maxY - minY));
    const originX = width / 2 - (maxX + minX) * scale / 2;
    const originY = height / 2 + (maxY + minY) * scale / 2;
    const x = value => originX + value * scale;
    const y = value => originY - value * scale;
    const gridStep = scale >= 14 ? 1 : 10 ** Math.ceil(Math.log10(14 / scale));

    ctx.clearRect(0, 0, width, height);
    function line(x1, y1, x2, y2) {
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
    }

    ctx.beginPath();
    for (let column = Math.ceil(-originX / scale / gridStep) * gridStep; x(column) <= width; column += gridStep) {
      line(x(column), 0, x(column), height);
    }
    for (let row = Math.ceil((originY - height) / scale / gridStep) * gridStep; y(row) >= 0; row += gridStep) {
      line(0, y(row), width, y(row));
    }
    ctx.lineWidth = 1;
    ctx.strokeStyle = '#29404e';
    ctx.stroke();

    ctx.beginPath();
    line(originX, 0, originX, height);
    line(0, originY, width, originY);
    ctx.strokeStyle = '#708593';
    ctx.stroke();
    ctx.fillStyle = '#becbd4';
    ctx.font = '14px system-ui';
    ctx.fillText('0', originX + 6, originY - 6);
    ctx.fillText('x', width - 18, originY - 6);
    ctx.fillText('y', originX + 6, 18);

    ctx.beginPath();
    for (let index = 1; index <= step; index++) {
      const previous = frames[index - 1];
      const next = frames[index];
      if (next.line) line(x(previous.x), y(previous.y), x(next.x), y(next.y));
    }
    ctx.strokeStyle = '#ffbd99';
    ctx.lineWidth = 3;
    ctx.stroke();

    const turtle = frames[step];
    ctx.save();
    ctx.translate(x(turtle.x), y(turtle.y));
    ctx.rotate(-turtle.angle);
    ctx.beginPath();
    ctx.moveTo(10, 0);
    ctx.lineTo(-7, -6);
    ctx.lineTo(-4, 0);
    ctx.lineTo(-7, 6);
    ctx.closePath();
    ctx.fillStyle = '#a4e7c2';
    ctx.fill();
    ctx.restore();
    return gridStep;
  }

  function page() {
    return `<h1>Черепашка</h1>
      <div class="turtle-layout">
        <section class="turtle-panel">
          <label for="turtle-exercise">Задание</label>
          <select id="turtle-exercise">${exercises.map((exercise, index) => `<option value="${index}">${exercise.name}</option>`).join('')}</select>
          <p id="turtle-question"></p>
          <label for="turtle-code">Команды Python</label>
          <textarea id="turtle-code" rows="8" maxlength="16000" spellcheck="false" autocapitalize="off" autocomplete="off"></textarea>
          <div class="turtle-actions">
            <button type="button" class="turtle-primary" data-draw>Нарисовать</button>
            <button type="button" data-step>Шаг</button>
            <button type="button" data-reset>Сбросить</button>
          </div>
          <details class="turtle-help">
            <summary>Поддерживаемые команды</summary>
            <p><code>forward(6)</code> и <code>backward(6)</code> двигают Черепашку, <code>left(90)</code> и <code>right(90)</code> поворачивают её в градусах. <code>goto(2, 3)</code> перемещает её в указанную точку. <code>penup()</code> поднимает перо, <code>pendown()</code> опускает.</p>
            <p>Команды можно повторять с помощью <code>for i in range(4):</code>. Строки внутри цикла пишутся с отступом. Стартовая точка — (0, 0), направление — вправо.</p>
          </details>
        </section>
        <section class="turtle-panel turtle-plot">
          <canvas width="640" height="420" role="img" aria-label="Рисунок Черепашки на координатной сетке"></canvas>
          <p id="turtle-status" class="turtle-status" role="status"></p>
          <form id="turtle-answer-form">
            <label for="turtle-answer">Ответ к исходному заданию</label>
            <div class="turtle-actions">
              <input id="turtle-answer" inputmode="numeric" pattern="[0-9]+" title="Введите целое неотрицательное число" maxlength="12" required autocomplete="off">
              <button type="submit" class="turtle-primary">Проверить</button>
            </div>
            <p id="turtle-feedback" class="turtle-status" role="status"></p>
            <details class="turtle-help" id="turtle-explanation">
              <summary>Разбор задания</summary>
              <p></p>
            </details>
          </form>
        </section>
      </div>`;
  }

  function mount(root) {
    const select = root.querySelector('#turtle-exercise');
    const code = root.querySelector('#turtle-code');
    const canvas = root.querySelector('canvas');
    const status = root.querySelector('#turtle-status');
    const form = root.querySelector('#turtle-answer-form');
    const question = root.querySelector('#turtle-question');
    const answer = root.querySelector('#turtle-answer');
    const feedback = root.querySelector('#turtle-feedback');
    const explanation = root.querySelector('#turtle-explanation');
    let frames;
    let lastCode;
    let step;

    function draw(mode) {
      try {
        if (mode === 'reset' || lastCode !== code.value || !frames) {
          frames = trace(code.value);
          lastCode = code.value;
          step = 0;
        }
        const end = frames.length - 1;
        if (mode === 'draw') step = end;
        if (mode === 'step') step = step === end ? 0 : step + 1;
        const gridStep = paint(canvas, frames, step);
        const number = value => new Intl.NumberFormat('ru', { maximumFractionDigits: 2 }).format(Math.abs(value) < 0.005 ? 0 : value);
        const { x, y } = frames[step];
        status.textContent = `Шаг ${step} из ${end} · (${number(x)}; ${number(y)}) · клетка ${gridStep} ед.`;
        delete status.dataset.tone;
      } catch (error) {
        paint(canvas, trace(''), 0);
        status.textContent = error.message;
        status.dataset.tone = 'error';
      }
    }

    function loadExercise() {
      const exercise = exercises[Number(select.value)];
      code.value = exercise.code;
      question.textContent = exercise.question || '';
      question.hidden = !exercise.question;
      form.hidden = exercise.answer === undefined;
      answer.value = '';
      feedback.textContent = '';
      delete feedback.dataset.tone;
      explanation.open = false;
      explanation.querySelector('p').textContent = exercise.explanation || '';
      draw('reset');
    }

    select.addEventListener('change', loadExercise);
    root.querySelector('[data-draw]').addEventListener('click', () => draw('draw'));
    root.querySelector('[data-step]').addEventListener('click', () => draw('step'));
    root.querySelector('[data-reset]').addEventListener('click', loadExercise);
    code.addEventListener('input', () => {
      status.textContent = 'Команды изменены. Нажмите «Нарисовать» или «Шаг».';
      delete status.dataset.tone;
    });
    answer.addEventListener('input', () => {
      feedback.textContent = '';
      delete feedback.dataset.tone;
    });
    form.addEventListener('submit', event => {
      event.preventDefault();
      const correct = Number(answer.value) === exercises[Number(select.value)].answer;
      feedback.textContent = correct ? 'Верно!' : 'Пока неверно. Проверьте, какие точки нужно считать.';
      feedback.dataset.tone = correct ? 'success' : 'error';
    });
    loadExercise();
  }

  return { page, mount };
})();
