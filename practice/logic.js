const logicBank = (() => {
  function mathTokens(text) {
    return (text.match(/[A-Z]²?|\d+|[^\s]/g) ?? []).map(token => {
      if (token.endsWith('²')) return `<msup><mi>${token[0]}</mi><mn>2</mn></msup>`;
      if (/^[A-Z]$/.test(token)) return `<mi>${token}</mi>`;
      if (/^\d+$/.test(token)) return `<mn>${token}</mn>`;
      return `<mo>${token === '<' ? '&lt;' : token}</mo>`;
    }).join('');
  }

  function mathContent(strings, groups) {
    return strings.map((text, index) => mathTokens(text) + (groups[index]?.markup ?? '')).join('');
  }

  function mathLabel(strings, groups) {
    return strings.map((text, index) => text + (groups[index]?.label ?? '')).join('');
  }

  function formula(strings, ...groups) {
    const label = mathLabel(strings, groups).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');
    return `<span class="logic-formula"><math aria-label="${label}">${mathContent(strings, groups)}</math></span>`;
  }

  function not(strings, ...groups) {
    return {
      markup: `<mrow class="logic-negation">${mathContent(strings, groups)}</mrow>`,
      label: `НЕ (${mathLabel(strings, groups)})`
    };
  }

  function table(columns, rows) {
    return `<table class="bank-code-table logic-table">
      <thead><tr>${columns.map(column => `<th scope="col">${column}</th>`).join('')}</tr></thead>
      <tbody>${rows.map(row => `<tr>${row.map(value => `<td>${value}</td>`).join('')}</tr>`).join('')}</tbody>
    </table>`;
  }

  function truthTable(rows) {
    return table(['X', 'Y', 'Z', 'F'], rows);
  }

  function matchExpression(rows, choices) {
    return `<p>Символом F обозначено одно из приведённых логических выражений от трёх аргументов X, Y, Z. Какие из выражений могут соответствовать данному фрагменту таблицы истинности F?</p>
      ${truthTable(rows)}${practiceParts(choices)}`;
  }

  function evaluateAt(expression, values) {
    return `<p>Определите значение логического выражения для ${values}.</p><p>${expression}</p>`;
  }

  function largestInteger(expression, condition) {
    return `<p>Каково наибольшее целое положительное число X, при котором ${condition} утверждение?</p><p>${expression}</p>`;
  }

  const firstTable = [[1, 1, 1, 1], [1, 1, 0, 1], [1, 0, 0, 1]];
  const expressions = {
    1: `<p>Составьте деревья вычисления и таблицы истинности для логических выражений.</p>
      ${practiceParts([
        formula`${not`A · B`} + A · B`,
        formula`A · B + ${not`A`} · ${not`B`} + A · ${not`B`}`,
        formula`(A + B) · (${not`A`} + ${not`B`}) · (A + ${not`B`})`,
        formula`A · ${not`B`} + B · ${not`C`} + C · ${not`A`}`,
        formula`A · ${not`B`} · C + ${not`A`} · B · ${not`C`} + B · C`,
        formula`A · (${not`B`} · C + ${not`A`}) · (${not`C`} + B)`,
        formula`${not`A · C`} + ${not`B · ${not`C`}`}`,
        formula`${not`(A + C)`} + ${not`(B + ${not`C`})`}`,
        formula`${not`${not`(${not`A`} · C)`} · ${not`(${not`B`} · C)`}`}`,
        formula`A · (C + B · ${not`C`}) + C · ${not`(A + B)`}`,
        formula`A · (C + ${not`(${not`B`} + C)`}) + B · ${not`(A · C)`}`
      ])}`,
    2: `<p>Составьте деревья вычисления и таблицы истинности для логических выражений.</p>
      ${practiceParts([
        formula`(A → B) + (${not`A`} → ${not`B`})`,
        formula`(${not`A`} → B) · (A → ${not`B`})`,
        formula`(A · B) → ${not`(${not`A`} + ${not`B`})`}`,
        formula`(A + ${not`B`}) → (A · B)`,
        formula`(A → ${not`B`}) · (A + C) · (${not`A`} → C)`,
        formula`(${not`A`} → ${not`B`}) → (A → ${not`C`})`,
        formula`A · B → (B + ${not`C`})`,
        formula`(${not`A`} → B) → ${not`(${not`A`} → ${not`C`})`}`,
        formula`(A ↔ B) + (${not`A`} ↔ B)`,
        formula`(A ↔ ${not`B`}) + (A ↔ C) + (${not`B`} ↔ C)`
      ])}`,
    3: matchExpression(firstTable, [
      formula`X + ${not`Y`} + ${not`Z`}`,
      formula`X + Y + Z`,
      formula`${not`X`} + Y + Z`,
      formula`${not`X`} + ${not`Y`} + ${not`Z`}`
    ]),
    4: `<p>Сколько различных логических функций соответствует частичной таблице истинности из задачи № 3?</p>${truthTable(firstTable)}`,
    5: 'Задано пять строк таблицы истинности логического выражения с тремя переменными. Сколько различных логических функций ей соответствует?',
    6: matchExpression([[0, 1, 0, 0], [1, 1, 0, 1], [0, 1, 1, 0]], [
      formula`${not`X`} + Y + ${not`Z`}`,
      formula`X · Y · ${not`Z`}`,
      formula`${not`X`} + ${not`Y`} + Z`,
      formula`X + ${not`Y`} · Z`
    ]),
    7: matchExpression([[1, 0, 0, 1], [0, 0, 0, 1], [1, 1, 1, 0]], [
      formula`X → (${not`Y`} + ${not`Z`})`,
      formula`${not`X`} · ${not`Y`} · ${not`Z`}`,
      formula`${not`X`} + ${not`Y`} + ${not`Z`}`,
      formula`X + Y + Z`
    ]),
    8: matchExpression([[1, 0, 0, 1], [0, 0, 0, 0], [1, 1, 1, 0]], [
      formula`X · ${not`Y`} · ${not`Z`}`,
      formula`X → (${not`Y`} + ${not`Z`})`,
      formula`X + Y + Z`,
      formula`Y → (X · Z)`
    ]),
    9: matchExpression([[0, 0, 0, 0], [0, 1, 1, 1], [1, 0, 0, 1]], [
      formula`(X + ${not`Y`}) → Z`,
      formula`(${not`X`} + Y) → Z`,
      formula`X + (Y → Z)`,
      formula`X + Y · Z`
    ]),
    10: evaluateAt(formula`(X > 2) → (X > 3)`, 'X = 1, 2, 3, 4'),
    11: evaluateAt(`${formula`((X < 5) → (X < 3))`} ${formula`· ((X < 2) → (X < 1))`}`, 'X = 1, 2, 3, 4'),
    12: evaluateAt(`${formula`((X > 3) + (X < 3))`} ${formula`→ (X < 1)`}`, 'X = 1, 2, 3, 4'),
    13: evaluateAt(`${formula`((X < 4) → (X < 3))`} ${formula`· ((X < 3) → (X < 1))`}`, 'X = 1, 2, 3, 4'),
    14: evaluateAt(`${formula`(X · (X − 8) > 2 · X − 25)`} ${formula`→ (X > 7)`}`, 'X = 4, 5, 6, 7'),
    15: `<p>Найдите все целые значения X, при которых логическое выражение ложно.</p><p>${formula`(X > 2) → (X > 5)`}</p>`,
    16: `<p>Найдите все целые значения X, при которых логическое выражение ложно.</p><p>${formula`((X > 0) + (X > 4)) → (X > 4)`}</p>`,
    17: 'Автопилот может работать, если исправен главный бортовой компьютер или два вспомогательных. Выполните формализацию и запишите логические формулы для высказываний «Автопилот работоспособен» и «Автопилот неработоспособен».',
    18: largestInteger(`${formula`(X(X + 3) > X² + 9)`} ${formula`→ (X(X + 2) ≤ X² + 11)`}`, 'истинно'),
    19: largestInteger(formula`(121 < X²) → (X > X + 5)`, 'истинно'),
    20: largestInteger(formula`(X(X + 6) + 9 > 0) → (X² > 45)`, 'ложно'),
    21: largestInteger(formula`(X² − 1 > 100) → (X(X − 1) < 100)`, 'истинно'),
    22: largestInteger(formula`(7X − 3 < 75) → (X(X − 1) > 65)`, 'ложно'),
    23: `<p>Известно, что для чисел A, B и C истинно следующее утверждение.</p>
      <p>${formula`((C < A) + (C < B))`} ${formula`· ${not`((C + 1) < A)`}`} ${formula`· ${not`((C + 1) < B)`}`}.</p>
      ${practiceParts(['Чему равно C, если A = 25 и B = 48?', 'Чему равно C, если A = 45 и B = 18?'])}`,
    24: `<p>Известно, что для чисел A, B и C истинно следующее утверждение.</p>
      <p>${formula`${not`(A = B)`}`} ${formula`· ((B < A) → (2C > A))`} ${formula`· ((A < B) → (A > 2C))`}.</p>
      <p>Чему равно A, если C = 10 и B = 22?</p>`
  };

  function queryProblem(rows, target, advanced = false) {
    const data = rows.map(([query, count]) => [`<code>${query.replaceAll('&', '&amp;')}</code>`, count]);
    return `<p>${advanced ? '<strong>★</strong> ' : ''}В таблице указано количество страниц, которые находит поисковый сервер по каждому запросу.</p>
      ${table(['Запрос', 'Страниц'], data)}
      <p>Сколько страниц найдёт этот сервер по запросу <code>${target.replaceAll('&', '&amp;')}</code>?</p>`;
  }

  function vennDiagram() {
    const circles = [
      {name: 'A', x: 35, y: 36, labelX: 17, labelY: 13},
      {name: 'B', x: 65, y: 36, labelX: 83, labelY: 13},
      {name: 'C', x: 50, y: 64, labelX: 50, labelY: 94}
    ];
    const regions = [[8, 67], [28, 34], [50, 28], [72, 34], [38, 53], [50, 47], [62, 53], [50, 76]];
    return `<div class="venn-diagram" role="img" aria-label="Диаграмма из кругов A, B и C. Область 1 вне кругов, 2 только в A, 3 в A и B вне C, 4 только в B, 5 в A и C вне B, 6 во всех трёх кругах, 7 в B и C вне A, 8 только в C.">
      ${circles.map(({name, x, y}) => `<span class="venn-circle venn-${name.toLowerCase()}" style="left:${x}%;top:${y}%"></span>`).join('')}
      ${circles.map(({name, labelX, labelY}) => `<span class="venn-label venn-${name.toLowerCase()}" style="left:${labelX}%;top:${labelY}%">${name}</span>`).join('')}
      ${regions.map(([x, y], index) => `<span class="venn-region" style="left:${x}%;top:${y}%">${index + 1}</span>`).join('')}
    </div>`;
  }

  const sets = {
    1: `<p>Используйте диаграмму с тремя переменными. Запишите логические выражения для объединения областей 2 + 5, 3 + 6, 4 + 7, 6 + 7, 5 + 6, 5 + 8, 7 + 8. Для каждой сложной области найдите два эквивалентных выражения.</p>
      ${vennDiagram()}`,
    2: queryProblem([['собаки', 200], ['кошки', 300], ['кошки | собаки', 450]], 'кошки & собаки'),
    3: queryProblem([['собаки', 200], ['кошки', 250], ['кошки & собаки', 50]], 'кошки | собаки'),
    4: queryProblem([
      ['собаки', 200], ['кошки', 250], ['лемуры', 450], ['кошки | собаки', 450],
      ['кошки & лемуры', 40], ['собаки & лемуры', 50]
    ], 'кошки | собаки | лемуры'),
    5: queryProblem([
      ['собаки', 250], ['кошки', 200], ['лемуры', 500], ['собаки & лемуры', 0],
      ['собаки & кошки', 20], ['кошки & лемуры', 10]
    ], 'кошки | собаки | лемуры'),
    6: queryProblem([
      ['собаки', 120], ['кошки', 270], ['лемуры', 100], ['кошки | собаки', 390],
      ['кошки & лемуры', 20], ['собаки & лемуры', 10]
    ], 'кошки | собаки | лемуры'),
    7: queryProblem([
      ['собаки', 50], ['кошки', 60], ['лемуры', 70], ['собаки | кошки', 80],
      ['собаки | лемуры', 100], ['лемуры & (собаки | кошки)', 20]
    ], 'кошки & (собаки | лемуры)', true)
  };

  return createPracticeBank({
    route: '/class/10/practice/logic',
    topic: 'Логика',
    grade: 10,
    sections: {
      operations: {title: 'Логические операции', tasks: expressions},
      venn: {title: 'Диаграммы Венна', tasks: sets, iconName: 'grid'}
    }
  });
})();
