const container = document.getElementById('quiz');
const lessons = JSON.parse(document.getElementById('quiz-data').textContent);
const nav = document.getElementById('lesson-nav');
const title = document.querySelector('.headline');
const sidebar = document.getElementById('sidebar');
const menu = document.getElementById('mobile-nav-toggle');
const main = document.getElementById('main');
const mobileLayout = window.matchMedia('(max-width: 1100px)');
const pages = [];
let quiz, questions, active;

document.getElementById('platform-link').hidden = !/^https?:$/.test(location.protocol);

function updateSidebar(answers, score) {
  const count = answers.filter(({ complete }) => complete).length;
  const total = questions.length;
  const progress = document.getElementById('sidebar-progress');
  document.getElementById('sidebar-count').textContent = `${count}/${total}`;
  progress.setAttribute('aria-valuenow', count);
  progress.setAttribute('aria-valuemax', total);
  progress.querySelector('.progress-fill').style.width = `${100 * count / total}%`;
  const link = nav.children[active];
  link.querySelector('.nav-item-meta').textContent = score !== undefined
    ? `Завершён · ${score}/${total} верно`
    : answers.some(({ started }) => started) ? 'В процессе' : 'Не начат';
  link.classList.toggle('completed', score !== undefined);
  pages[active].answers = answers;
  pages[active].score = score;
}

function setMenu(open) {
  const expanded = mobileLayout.matches && open;
  document.body.classList.toggle('sidebar-open', expanded);
  menu.setAttribute('aria-expanded', String(expanded));
  sidebar.inert = mobileLayout.matches && !expanded;
  main.inert = expanded;
}

function closeMenu() { setMenu(false); menu.focus(); }
menu.addEventListener('click', () => {
  if (menu.getAttribute('aria-expanded') === 'true') closeMenu();
  else { setMenu(true); nav.children[active].focus(); }
});
document.getElementById('sidebar-backdrop').addEventListener('click', closeMenu);
document.addEventListener('keydown', (event) => {
  if (menu.getAttribute('aria-expanded') !== 'true') return;
  if (event.key === 'Escape') closeMenu();
  if (event.key === 'Tab') {
    const items = [menu, ...sidebar.querySelectorAll('a:not([hidden])')];
    const focused = items.indexOf(document.activeElement);
    event.preventDefault();
    items[(focused + (event.shiftKey ? -1 : 1) + items.length) % items.length].focus();
  }
});
mobileLayout.addEventListener('change', () => {
  const restore = mobileLayout.matches && sidebar.contains(document.activeElement);
  setMenu(false);
  if (restore) menu.focus();
});
nav.addEventListener('click', event => {
  const link = event.target.closest('a');
  if (link && link === nav.children[active]) {setMenu(false); title.focus();}
});

const hint = {
  single: 'Выберите один вариант.',
  multi: 'Отметьте все подходящие варианты.',
  match: 'Для каждой строки выберите подходящий вариант.',
};

function escapeHtml(text) {
  const element = document.createElement('span');
  element.textContent = text;
  return element.innerHTML;
}

function optionKey(index) {
  return 'АБВГДЕЖЗ'[index] ?? String(index + 1);
}

function renderChoices(question, name) {
  if (question.type === 'match') {
    const options = question.options.map((option, index) =>
      `<option value="${index}">${optionKey(index)}. ${escapeHtml(option)}</option>`).join('');
    const reference = question.options.map((option, index) => `<div class="matching-reference-item">
      <span class="matching-reference-key">${optionKey(index)}</span><span>${escapeHtml(option)}</span>
    </div>`).join('');
    const rows = question.rows.map((row, index) => `<label class="matching-row">
      <span class="matching-left"><span class="matching-left-key">${index + 1}</span><span>${escapeHtml(row)}</span></span>
      <select class="matching-select" name="${name}"><option value="">Выберите вариант</option>${options}</select>
    </label>`).join('');
    return `<div class="matching-layout">
      <div class="matching-reference"><div class="matching-reference-title">Варианты</div>${reference}</div>
      <div class="matching-grid">${rows}</div>
    </div>`;
  }

  const single = question.type === 'single';
  return question.options.map((option, index) => `<label class="option-item">
    <input type="${single ? 'radio' : 'checkbox'}" name="${name}" value="${index}">
    <span><strong>${optionKey(index)}.</strong> ${escapeHtml(option)}</span>
  </label>`).join('');
}

function readAnswers(form) {
  const fields = new FormData(form);
  return questions.map((question, index) => {
    const values = fields.getAll(`answer-${index + 1}`).map((value) => value === '' ? null : Number(value));
    const started = values.some((value) => value !== null);
    const complete = started && (question.type !== 'match' || values.every((value) => value !== null));
    return { values, started, complete };
  });
}

function isCorrect(question, answer) {
  const { values, complete } = answer;
  if (!complete || values.length !== question.correct.length) return false;
  return question.type === 'match'
    ? values.every((value, index) => value === question.correct[index])
    : values.every((value) => question.correct.includes(value));
}

function renderReply(question, indices) {
  if (question.type === 'single') return `<p>${escapeHtml(question.options[indices[0]])}</p>`;
  return `<ul class="review-answers">${indices.map((index, rowIndex) => `<li>
    ${question.type === 'match' ? `<strong>${escapeHtml(question.rows[rowIndex])}</strong> · ` : ''}
    ${index === null ? 'Пропуск' : escapeHtml(question.options[index])}
  </li>`).join('')}</ul>`;
}

function renderFeedback(question, answer, correct) {
  const status = correct ? 'Верно' : !answer.started ? 'Ответ пропущен' : answer.complete ? 'Есть ошибка' : 'Ответ заполнен частично';
  return `<div class="feedback ${correct ? 'correct' : 'wrong'}" data-correct="${correct}">
    <h3>${status}</h3>
    ${!correct && answer.started ? `<div class="reply"><strong>Ваш ответ</strong>${renderReply(question, answer.values)}</div>` : ''}
    <div class="reply"><strong>Верный ответ</strong>${renderReply(question, question.correct)}</div>
    <p class="pilot-explanation">${escapeHtml(question.explanation)}</p>
    <p class="muted pilot-time">Запись занятия · ${escapeHtml(question.time)}</p>
  </div>`;
}

function renderQuestion(question, index) {
  const number = index + 1;
  return `<article class="question-card pilot-question" data-question="${number}" data-type="${question.type}">
    <div class="question-top"><span class="badge" id="question-number-${number}">Вопрос ${number} из ${questions.length}</span></div>
    <fieldset aria-describedby="question-hint-${number}">
      <legend aria-describedby="question-number-${number}">${escapeHtml(question.prompt)}</legend>
      <div class="field-block">
        <p class="question-hint" id="question-hint-${number}">${hint[question.type]}</p>
        ${renderChoices(question, `answer-${number}`)}
      </div>
    </fieldset>
  </article>`;
}

function renderTest() {
  quiz.innerHTML = `
    <div class="panel intro">
      <p>Отвечайте в любом порядке. После проверки увидите результат, разбор и таймкоды записи.</p>
      <details class="skills">
        <summary>Что проверяют вопросы</summary>
        <ol>${questions.map(({ goal }) => `<li>${escapeHtml(goal)}</li>`).join('')}</ol>
      </details>
    </div>
    <div id="test-result"></div>
    <form id="pilot-form">
      ${questions.map(renderQuestion).join('')}
      <div class="lesson-actions"><button type="submit" class="btn primary" data-action="check">Завершить и проверить</button></div>
    </form>`;
  updateSidebar(readAnswers(quiz.querySelector('#pilot-form')));
}

container.addEventListener('change', (event) => {
  const form = event.target.form;
  if (form) updateSidebar(readAnswers(form));
});

container.addEventListener('submit', (event) => {
  event.preventDefault();
  const form = event.target;
  const submit = form.querySelector('[data-action="check"]');
  if (submit.hidden) return;

  const answers = readAnswers(form);
  const grades = questions.map((question, index) => isCorrect(question, answers[index]));
  const score = grades.filter(Boolean).length;
  for (const [index, card] of form.querySelectorAll('.question-card').entries()) {
    card.querySelector('fieldset').disabled = true;
    card.insertAdjacentHTML('beforeend', renderFeedback(questions[index], answers[index], grades[index]));
  }
  submit.hidden = true;
  quiz.querySelector('#test-result').innerHTML = `
    <div class="result-strip"><h2 class="score" tabindex="-1">Верных ответов — ${score} из ${questions.length}</h2></div>
    <div class="lesson-actions"><button type="button" class="btn primary" data-action="retry">Пройти ещё раз</button></div>`;
  updateSidebar(answers, score);
  quiz.querySelector('.score').focus();
});

container.addEventListener('click', (event) => {
  if (event.target.closest('button')?.dataset.action === 'retry') {
    const keepSkillsOpen = quiz.querySelector('.skills').open;
    renderTest();
    quiz.querySelector('.skills').open = keepSkillsOpen;
    document.querySelector('.headline').focus();
  }
});


function showLesson() {
  setMenu(false);
  const match = /^#lesson-([1-4])$/.exec(location.hash);
  active = match ? Number(match[1]) - 1 : 0;
  questions = lessons[active].questions;
  title.textContent = `Занятие ${active + 1}`;
  document.querySelector('.subline').textContent = lessons[active].title;
  document.title = `${lessons[active].title} · AI Architect`;
  for (const [i, link] of [...nav.children].entries()) {
    link.classList.toggle('active', i === active);
    if (i === active) link.setAttribute('aria-current','page');
    else link.removeAttribute('aria-current');
  }
  if (!pages[active]) pages[active] = {node: document.createElement('div')};
  const page = pages[active];
  quiz = page.node;
  container.replaceChildren(quiz);
  if (page.answers) updateSidebar(page.answers, page.score);
  else renderTest();
  window.scrollTo(0,0);
}

nav.innerHTML = lessons.map((lesson, i) => `<a class="nav-item course-link" href="#lesson-${i+1}">Занятие ${i+1}. ${escapeHtml(lesson.title)}<span class="nav-item-meta">Не начат</span></a>`).join('');
window.addEventListener('hashchange', () => {showLesson(); title.focus();});
showLesson();
