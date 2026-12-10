// server/server.js: локальний сервер на Express (практикум 14).
// Обрано Express, бо він спрощує роздачу статики та параметри шляху (:id).

const express = require('express');
const path = require('path');
const questions = require('./data/questions.json');

const app = express();
const PORT = process.env.PORT || 3000;

app.disable('x-powered-by');
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  next();
});

const ROOT = path.join(__dirname, '..'); // тека з index.html, css/ і js/

// GET /api/questions: локальний набір питань у форматі Open Trivia Database.
// Параметр ?amount= обмежує кількість; ?category= поки що ігнорується,
// бо локальний набір невеликий і не поділений на категорії.
app.get('/api/questions', (req, res) => {
  const amount = Number.parseInt(req.query.amount, 10);
  const list = Number.isInteger(amount) && amount > 0 ? questions.slice(0, amount) : questions;
  res.json({ response_code: 0, results: list });
});

// GET /api/questions/:id: одне питання або 404 із JSON-повідомленням.
app.get('/api/questions/:id', (req, res) => {
  const id = Number(req.params.id);
  const question = questions.find(q => q.id === id);
  if (!question) {
    return res.status(404).json({ error: `Питання з id ${req.params.id} не знайдено` });
  }
  res.json(question);
});

// Статичні файли клієнтської частини (тека server/ у доступ не потрапляє).
app.use('/css', express.static(path.join(ROOT, 'css')));
app.use('/js', express.static(path.join(ROOT, 'js')));
app.get(['/', '/index.html'], (req, res) => {
  res.sendFile(path.join(ROOT, 'index.html'));
});

// Будь-який інший шлях: 404 з JSON, а не порожня відповідь.
app.use((req, res) => {
  res.status(404).json({ error: `Шлях ${req.path} не знайдено` });
});

app.listen(PORT, () => {
  console.log(`Сервер запущено: http://localhost:${PORT}`);
});