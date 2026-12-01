const quiz = document.getElementById('quiz');
const lessons = JSON.parse(document.getElementById('quiz-data').textContent);
const attempts = lessons.map(() => ({ answers: [], position: 0 }));
let activeLesson = null;

document.getElementById('platform-link').hidden = !/^https?:$/.test(location.protocol);

function escapeHtml(text) {
  const element = document.createElement('span');
  element.textContent = text;
  return element.innerHTML;
}

function score(lesson, attempt) {
  return lesson.questions.filter((question, index) => attempt.answers[index] === question.correct).length;
}

function questionCount(count) {
  if (count % 100 >= 11 && count % 100 <= 14) return `${count} вопросов`;
  if (count % 10 === 1) return `${count} вопрос`;
  if (count % 10 >= 2 && count % 10 <= 4) return `${count} вопроса`;
  return `${count} вопросов`;
}

function renderLessons(focusIndex) {
  quiz.innerHTML = `
    <p>В каждом тесте шесть рабочих ситуаций. После ответа вы увидите разбор и минуту записи, где обсуждали тему. Результат доступен до перезагрузки страницы.</p>
    <ul class="lessons">
      ${lessons.map((lesson, index) => {
        const attempt = attempts[index];
        const total = lesson.questions.length;
        const complete = attempt.position === total;
        const button = complete ? 'Смотреть результат' : attempt.answers.length ? 'Продолжить' : 'Начать тест';
        const result = complete ? ` · ${score(lesson, attempt)} из ${total} верно` : '';
        return `
          <li class="card">
            <span class="label">Занятие ${index + 1}</span>
            <h2 id="lesson-${index}">${escapeHtml(lesson.title)}</h2>
            <span class="muted card-meta">${questionCount(total)}${result}</span>
            <button type="button" class="primary" data-start="${index}" id="start-${index}"
              aria-labelledby="start-${index} lesson-${index}">${button}</button>
          </li>`;
      }).join('')}
    </ul>`;

  if (focusIndex !== undefined) quiz.querySelector(`#start-${focusIndex}`).focus();
}

function renderAnswer(option, index, checked, correct) {
  const answered = checked !== undefined;
  const isCorrect = answered && index === correct;
  const isWrong = answered && index === checked && index !== correct;
  const answerClass = isCorrect ? 'correct' : isWrong ? 'incorrect' : '';
  const tag = isCorrect ? 'Верный ответ' : isWrong ? 'Ваш ответ' : '';

  return `
    <label class="answer ${answerClass}">
      <input type="radio" name="answer" value="${index}" required
        ${index === checked ? 'checked' : ''} ${answered ? 'disabled' : ''}>
      <span>
        ${escapeHtml(option)}
        ${tag ? `<span class="answer-tag">${tag}</span>` : ''}
      </span>
    </label>`;
}

function renderQuestion(lesson, attempt) {
  const index = attempt.position;
  const question = lesson.questions[index];
  const answer = attempt.answers[index];
  const answered = answer !== undefined;
  return `
    <label class="progress-label muted" for="progress">Вопрос ${index + 1} из ${lesson.questions.length}</label>
    <progress id="progress" value="${attempt.answers.length}" max="${lesson.questions.length}"></progress>
    <form>
      <fieldset>
        <legend tabindex="-1">${escapeHtml(question.prompt)}</legend>
        <div class="answers">
          ${question.options.map((option, position) => renderAnswer(option, position, answer, question.correct)).join('')}
        </div>
      </fieldset>
      ${answered ? `
        <div class="feedback" aria-labelledby="feedback-title">
          <h3 id="feedback-title" tabindex="-1">${answer === question.correct ? 'Верно' : 'Ответ неверный'}</h3>
          <p>${escapeHtml(question.explanation)}</p>
          <p class="muted">Запись занятия · ${escapeHtml(question.source_time)}</p>
        </div>
        <div class="actions">
          <button type="button" class="primary" data-action="next">
            ${index + 1 === lesson.questions.length ? 'Смотреть результат' : 'Следующий вопрос'}
          </button>
        </div>` : `
        <div class="actions"><button type="submit" class="primary">Проверить ответ</button></div>`}
    </form>`;
}

function renderResult(lesson, attempt) {
  const missed = lesson.questions
    .map((question, position) => ({ question, answer: attempt.answers[position] }))
    .filter(({ question, answer }) => answer !== question.correct);

  return `
    <h3 class="score" tabindex="-1">Верных ответов — ${score(lesson, attempt)} из ${lesson.questions.length}</h3>
    ${missed.length ? `
      <h4>Разбор ошибок</h4>
      <ul class="review">
        ${missed.map(({ question, answer }) => `
          <li>
            <details>
              <summary>${escapeHtml(question.prompt)}</summary>
              <p><strong>Ваш ответ</strong> · ${escapeHtml(question.options[answer])}</p>
              <p><strong>Верный ответ</strong> · ${escapeHtml(question.options[question.correct])}</p>
              <p>${escapeHtml(question.explanation)}</p>
              <p class="muted">Запись занятия · ${escapeHtml(question.source_time)}</p>
            </details>
          </li>`).join('')}
      </ul>` : ''}
    <div class="actions"><button type="button" class="primary" data-action="retry">Пройти ещё раз</button></div>`;
}

function renderTest() {
  const lesson = lessons[activeLesson];
  const attempt = attempts[activeLesson];
  const done = attempt.position === lesson.questions.length;
  quiz.innerHTML = `
    <section class="test" aria-labelledby="test-title">
      <header class="test-head">
        <div>
          <p class="label">Занятие ${activeLesson + 1}</p>
          <h2 id="test-title">${escapeHtml(lesson.title)}</h2>
        </div>
        <button type="button" data-action="list">К списку тестов</button>
      </header>
      ${done ? renderResult(lesson, attempt) : renderQuestion(lesson, attempt)}
    </section>`;
  const focusTarget = quiz.querySelector('.score, #feedback-title') || quiz.querySelector('legend');
  focusTarget.focus();
}

quiz.addEventListener('submit', (event) => {
  event.preventDefault();
  const answer = new FormData(event.target).get('answer');
  if (answer === null || activeLesson === null) return;
  const attempt = attempts[activeLesson];
  attempt.answers[attempt.position] = Number(answer);
  renderTest();
});

quiz.addEventListener('click', (event) => {
  const button = event.target.closest('button');
  if (!button) return;

  if (button.hasAttribute('data-start')) {
    location.hash = 'lesson-' + (Number(button.dataset.start) + 1);
    return;
  }

  if (button.dataset.action === 'list') {
    location.hash = '';
    return;
  }

  if (button.dataset.action === 'next') {
    attempts[activeLesson].position += 1;
    renderTest();
  }

  if (button.dataset.action === 'retry') {
    attempts[activeLesson] = { answers: [], position: 0 };
    renderTest();
  }
});

function openLinkedLesson() {
  const match = /^#lesson-([1-4])$/.exec(location.hash);
  if (match) {
    activeLesson = Number(match[1]) - 1;
    renderTest();
  } else {
    const previous = activeLesson;
    activeLesson = null;
    renderLessons(previous ?? undefined);
  }
}

window.addEventListener('hashchange', openLinkedLesson);
openLinkedLesson();
