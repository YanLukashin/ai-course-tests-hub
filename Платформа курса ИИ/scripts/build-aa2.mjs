import { mkdir, readFile, writeFile } from 'node:fs/promises';

const platform = new URL('../', import.meta.url);
const read = (path) => readFile(new URL(path, platform), 'utf8');

const [data, template, platformCss, styles, script] = await Promise.all([
  read('data/aa2-tests.json'),
  read('app/aa2.template.html'),
  read('app/styles.css'),
  read('app/aa2.css'),
  read('app/aa2.js'),
]);

const lessons = JSON.parse(data);
const hasText = (value) => typeof value === 'string' && value.trim().length > 0;
function validQuestion(question) {
  const { prompt, options, correct, goal, time, explanation, type, rows } = question ?? {};
  return /^\d{2,3}:[0-5]\d$/.test(time) && [prompt, goal, time, explanation].every(hasText)
    && ['single', 'multi', 'match'].includes(type)
    && Array.isArray(options) && options.length >= 2 && options.every(hasText)
    && new Set(options.map((option) => option.trim())).size === options.length
    && Array.isArray(correct) && correct.length > 0
    && correct.every((answer) => Number.isInteger(answer) && answer >= 0 && answer < options.length)
    && (type === 'match'
      ? Array.isArray(rows) && rows.every(hasText) && rows.length === correct.length
      : new Set(correct).size === correct.length && (type === 'single' ? correct.length === 1 : correct.length >= 2));
}

if (!Array.isArray(lessons) || lessons.length !== 4) {
  throw new Error('В data/aa2-tests.json должно быть четыре занятия по порядку.');
}

for (const [index, lesson] of lessons.entries()) {
  if (!hasText(lesson?.title) || !Array.isArray(lesson.questions) || lesson.questions.length !== 6) {
    throw new Error(`У занятия ${index + 1} нет названия или вопросов.`);
  }
  for (const [position, question] of lesson.questions.entries()) {
    if (!validQuestion(question)) {
      throw new Error(`Неверные данные: занятие ${index + 1}, вопрос ${position + 1}.`);
    }
  }
}

const contents = {
  STYLES: platformCss.trim() + '\n' + styles.trim(),
  QUESTIONS: JSON.stringify(lessons).replaceAll('<', '\\u003c'),
  SCRIPT: script.trim(),
};
const html = template.replace(/<!-- (STYLES|QUESTIONS|SCRIPT) -->/g, (_, key) => contents[key]);
const output = new URL('aa2/', platform);

await mkdir(output, { recursive: true });
await writeFile(new URL('index.html', output), html);
console.log(`aa2/index.html · ${lessons.length} теста · ${lessons.reduce((total, lesson) => total + lesson.questions.length, 0)} вопросов`);
