import { mkdir, readFile, writeFile } from 'node:fs/promises';

const platform = new URL('../', import.meta.url);
const read = (path) => readFile(new URL(path, platform), 'utf8');

const [data, template, styles, script] = await Promise.all([
  read('data/aa2-tests.json'),
  read('app/aa2.template.html'),
  read('app/aa2.css'),
  read('app/aa2.js'),
]);

const lessons = JSON.parse(data);
const hasText = (value) => typeof value === 'string' && value.trim().length > 0;
const validQuestion = (question) =>
  hasText(question?.prompt)
  && Array.isArray(question.options)
  && question.options.length === 4
  && question.options.every(hasText)
  && new Set(question.options.map((option) => option.trim())).size === question.options.length
  && Number.isInteger(question.correct)
  && question.correct >= 0
  && question.correct < question.options.length
  && hasText(question.explanation)
  && typeof question.source_time === 'string'
  && /^\d{1,3}:[0-5]\d$/.test(question.source_time);

if (!Array.isArray(lessons) || lessons.length !== 4) {
  throw new Error('В data/aa2-tests.json должно быть четыре занятия по порядку.');
}

for (const [index, lesson] of lessons.entries()) {
  if (!hasText(lesson?.title) || !Array.isArray(lesson.questions) || !lesson.questions.length) {
    throw new Error(`У занятия ${index + 1} нет названия или вопросов.`);
  }
  for (const [position, question] of lesson.questions.entries()) {
    if (!validQuestion(question)) {
      throw new Error(`Неверные данные: занятие ${index + 1}, вопрос ${position + 1}.`);
    }
  }
}

const contents = {
  STYLES: styles.trim(),
  QUESTIONS: JSON.stringify(lessons).replaceAll('<', '\\u003c'),
  SCRIPT: script.trim(),
};
const html = template.replace(/<!-- (STYLES|QUESTIONS|SCRIPT) -->/g, (_, key) => contents[key]);
const output = new URL('aa2/', platform);

await mkdir(output, { recursive: true });
await writeFile(new URL('index.html', output), html);
console.log(`aa2/index.html · ${lessons.length} теста · ${lessons.reduce((total, lesson) => total + lesson.questions.length, 0)} вопросов`);
