// Фреймворк: React 18 (через CDN). Обрано, бо рендер списку робиться звичайним
// map() у JSX, без окремого синтаксису шаблонів, і працює без збірки та Node.js.
// Маршрутизація: hash-based (location.hash) без бібліотек, див. js/router.js.
// Обрано, бо hash не потребує налаштувань сервера.

const { useState, useEffect, useRef } = React;

// Час на відповідь (секунди) залежно від складності питання з API.
const TIME_BY_DIFFICULTY = { easy: 15, medium: 20, hard: 25 };
const TIMER_SIZE = 120;

// Категорії для стартового екрана (id із opentdb; порожній id = будь-яка).
const CATEGORIES = [
  { id: '', name: 'Будь-яка категорія' },
  { id: '9', name: 'Загальні знання' },
  { id: '17', name: 'Наука і природа' },
  { id: '18', name: 'Комп’ютери' },
  { id: '21', name: 'Спорт' },
  { id: '22', name: 'Географія' },
  { id: '23', name: 'Історія' }
];

// Формує URL запиту з урахуванням обраної категорії.
// Локальний ендпоінт сервера замість opentdb.com.
function buildApiUrl(category) {
  return '/api/questions?amount=10' + (category ? `&category=${category}` : '');
}

// Розкодовує HTML-сутності (&quot;, &#039; тощо) у звичайний текст.
function decodeHtml(text) {
  return new DOMParser().parseFromString(text, 'text/html').documentElement.textContent;
}

// Перемішує копію масиву.
function shuffle(array) {
  const result = [...array];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

// Перетворює results[] з API на формат { id, question, options, correctIndex, timeLimit }.
function mapResults(results) {
  return results.map((item, index) => {
    const correct = decodeHtml(item.correct_answer);
    const options = shuffle([correct, ...item.incorrect_answers.map(decodeHtml)]);
    return {
      id: index,
      question: decodeHtml(item.question),
      options,
      correctIndex: options.indexOf(correct),
      difficulty: item.difficulty,
      timeLimit: TIME_BY_DIFFICULTY[item.difficulty] || 20
    };
  });
}

// Малює один кадр таймера: трек, дуга, що зменшується, і число секунд.
function drawTimer(ctx, remaining, duration) {
  const center = TIMER_SIZE / 2;
  const radius = 48;
  const fraction = remaining / duration;
  const start = -Math.PI / 2; // початок дуги: вгорі

  ctx.clearRect(0, 0, TIMER_SIZE, TIMER_SIZE);
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';

  // Фонове кільце
  ctx.strokeStyle = '#f3e8ff';
  ctx.beginPath();
  ctx.arc(center, center, radius, 0, Math.PI * 2);
  ctx.stroke();

  // Дуга залишку часу: що менше часу, то коротша дуга
  if (fraction > 0) {
    ctx.strokeStyle = remaining <= 5 ? '#b91c1c' : '#5b21b6';
    ctx.beginPath();
    ctx.arc(center, center, radius, start, start + fraction * Math.PI * 2);
    ctx.stroke();
  }

  // Число секунд у центрі
  ctx.fillStyle = '#1e1b4b';
  ctx.font = '800 28px Nunito, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(Math.ceil(remaining)), center, center);
}

// Canvas-таймер: цикл requestAnimationFrame працює, поки running === true.
function TimerCanvas({ duration, running, onTimeout }) {
  const canvasRef = useRef(null);
  const remainingRef = useRef(duration);   // залишок часу (не стан, щоб не перерендерювати щокадру)
  const onTimeoutRef = useRef(onTimeout);  // завжди актуальний обробник
  onTimeoutRef.current = onTimeout;
  const dpr = window.devicePixelRatio || 1;

  useEffect(() => {
    const ctx = canvasRef.current.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    let rafId = null;
    let last = null;

    function frame(now) {
      if (last === null) last = now;
      // Обмежуємо крок 100 мс: у прихованій вкладці час не спливає
      const dt = Math.min(now - last, 100) / 1000;
      last = now;

      remainingRef.current = Math.max(0, remainingRef.current - dt);
      drawTimer(ctx, remainingRef.current, duration);

      if (remainingRef.current === 0) {
        onTimeoutRef.current(); // час вийшов
        return;
      }
      rafId = requestAnimationFrame(frame);
    }

    drawTimer(ctx, remainingRef.current, duration); // перший кадр і кадр у паузі
    if (running) rafId = requestAnimationFrame(frame);

    // Зупинка циклу: відповідь, перехід до наступного питання, вихід зі сторінки
    return () => cancelAnimationFrame(rafId);
  }, [running, duration]);

  return (
    <div className="timer-wrap">
      <canvas
        ref={canvasRef}
        width={TIMER_SIZE * dpr}
        height={TIMER_SIZE * dpr}
        style={{ width: TIMER_SIZE, height: TIMER_SIZE }}
        role="img"
        aria-label="Таймер відповіді"
      />
    </div>
  );
}

// Дочірній компонент: дані лише через props, без глобальних змінних.
function QuizQuestion({ question, options, correctIndex, selectedIndex, onAnswer }) {
  const answered = selectedIndex !== null;

  return (
    <>
      <p className="question-text">{question}</p>
      <ul className="answers-list">
        {options.map((text, i) => {
          let className = 'answer-btn';
          if (answered && i === correctIndex) className += ' is-correct';
          else if (answered && i === selectedIndex) className += ' is-error';

          return (
            <li key={text}>
              <button
                type="button"
                className={className}
                disabled={answered}
                onClick={() => onAnswer(i)}
              >
                <span className="answer-text">{text}</span>
                {answered && i === selectedIndex && (
                  <span className="a11y-indicator">
                    {i === correctIndex ? '✓ Правильно' : '✗ Помилка'}
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </>
  );
}

// Список результатів: сортування масиву з getAllItems на клієнті.
// Кожна картка це посилання на сторінку деталей (data-link).
function ResultsList({ results, error }) {
  const sorted = [...results].sort(
    (a, b) => b.score / b.total - a.score / a.total || new Date(b.date) - new Date(a.date)
  );

  return (
    <section id="results">
      <h2>Історія результатів</h2>
      {error && <p className="status status-error" role="alert">{error}</p>}
      {!error && sorted.length === 0 && (
        <p className="status">Поки що немає збережених результатів. Пройдіть квіз!</p>
      )}
      <ul className="results-grid">
        {sorted.map(r => (
          <li key={r.id}>
            <a href={`#/results/${r.id}`} data-link className="card-link">
              <article className="card">
                <div>
                  <h3>Спроба №{r.id}</h3>
                  <p className="date">Дата: {new Date(r.date).toLocaleDateString('uk-UA')}</p>
                </div>
                <p className="badge">Результат: {r.score}/{r.total}</p>
              </article>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}

// ---------- View-компоненти (сторінки SPA) ----------

// Маршрут '/': стартовий екран, вибір категорії та кнопка «Почати».
function StartPage({ category, onCategoryChange }) {
  return (
    <section className="page-card">
      <h2 className="start-title">Готові до вікторини?</h2>
      <p className="question-text">Оберіть категорію й натисніть «Почати».</p>
      <ul className="answers-list">
        {CATEGORIES.map(c => (
          <li key={c.id}>
            <button
              type="button"
              className={'answer-btn' + (c.id === category ? ' is-selected' : '')}
              onClick={() => onCategoryChange(c.id)}
            >
              <span className="answer-text">{c.name}</span>
            </button>
          </li>
        ))}
      </ul>
      <button type="button" className="action-btn" onClick={() => navigate('/quiz')}>
        Почати
      </button>
    </section>
  );
}

// Маршрут '/quiz': проходження питань (fetch, практикум 9) із таймером.
function QuizPage({ category }) {
  const [quizData, setQuizData] = useState([]);
  const [userAnswers, setUserAnswers] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [dbError, setDbError] = useState('');

  async function loadData() {
    try {
      setLoading(true);
      setError('');

      const response = await fetch(buildApiUrl(category));
      if (!response.ok) {
        throw new Error(`Помилка HTTP: ${response.status}`);
      }

      const data = await response.json();
      if (data.response_code !== 0) {
        throw new Error(`API повернув response_code ${data.response_code}`);
      }

      setQuizData(mapResults(data.results));
      setCurrentIndex(0);
      setUserAnswers([]);
      setScore(0);
    } catch (err) {
      console.error('Не вдалося завантажити питання:', err);
      setError('Не вдалося завантажити питання. Перевірте інтернет-з’єднання та спробуйте ще раз.');
    } finally {
      setLoading(false);
    }
  }

  // Зберігає результат завершеного квізу в IndexedDB.
  async function saveResult(finalScore) {
    try {
      await addItem({ date: new Date().toISOString(), score: finalScore, total: quizData.length });
    } catch (err) {
      console.error('Не вдалося зберегти результат:', err);
      setDbError('Не вдалося зберегти результат у сховищі.');
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  const total = quizData.length;
  const current = quizData[currentIndex];
  const currentAnswer = userAnswers.find(a => a.questionIndex === currentIndex);
  const selectedIndex = currentAnswer ? currentAnswer.chosenIndex : null;
  const answered = currentAnswer !== undefined;
  const finished = total > 0 && userAnswers.length === total;
  const percent = total ? Math.round((userAnswers.length / total) * 100) : 0;

  // Подія з дочірнього компонента: перевіряє відповідь і оновлює бали.
  // chosenIndex === -1 означає, що час на відповідь вичерпано.
  function handleAnswer(chosenIndex) {
    if (answered) return;
    const isCorrect = chosenIndex === current.correctIndex;
    setUserAnswers(prev => [...prev, { questionIndex: currentIndex, chosenIndex, isCorrect }]);
    if (isCorrect) setScore(prev => prev + 1);

    // Остання відповідь: квіз завершено, зберігаємо результат.
    if (userAnswers.length + 1 === total) {
      saveResult(isCorrect ? score + 1 : score);
    }
  }

  function handleNext() {
    if (currentIndex < total - 1) {
      setCurrentIndex(prev => prev + 1);
    } else {
      setCurrentIndex(0);
      setUserAnswers([]);
      setScore(0);
    }
  }

  return (
    <>
      <section id="questions">
        {loading && <p className="status">Завантаження питань…</p>}
        {error && <p className="status status-error" role="alert">{error}</p>}
        {dbError && <p className="status status-error" role="alert">{dbError}</p>}

        {current && (
          <>
            <h2 className="huge-question-number">
              {String(currentIndex + 1).padStart(2, '0')}
            </h2>
            <TimerCanvas
              key={`${current.id}-${current.question}`}
              duration={current.timeLimit}
              running={!answered && !loading}
              onTimeout={() => handleAnswer(-1)}
            />
            <QuizQuestion
              key={current.id}
              question={current.question}
              options={current.options}
              correctIndex={current.correctIndex}
              selectedIndex={selectedIndex}
              onAnswer={handleAnswer}
            />
            {answered && selectedIndex === -1 && (
              <p className="status status-error">Час вийшов!</p>
            )}
            {finished && (
              <p className="status">Квіз завершено: {score} з {total}</p>
            )}
            {answered && (
              <button type="button" className="action-btn" onClick={handleNext}>
                {currentIndex < total - 1 ? 'Наступне питання' : 'Почати спочатку'}
              </button>
            )}
            {finished && (
              <a href="#/results" data-link className="action-btn">Мої результати</a>
            )}
          </>
        )}

        <button type="button" className="action-btn" onClick={loadData} disabled={loading}>
          Оновити
        </button>
      </section>

      <div className="progress-container">
        <div className="progress-info">
          <span className="progress-text">
            Питання {total ? currentIndex + 1 : 0} з {total}
          </span>
          <span className="progress-text">Бали: {score}</span>
          <span className="progress-percent">{percent}%</span>
        </div>
        <div className="progress-track">
          <div className="progress-fill" style={{ width: `${percent}%` }}></div>
        </div>
      </div>
    </>
  );
}

// Маршрут '/results': історія результатів зі сховища results (IndexedDB).
function ResultsPage() {
  const [results, setResults] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    (async () => {
      try {
        setResults(await getAllItems());
      } catch (err) {
        console.error('IndexedDB недоступна:', err);
        setError('Не вдалося працювати зі сховищем результатів. Можливо, IndexedDB недоступна (наприклад, у приватному режимі).');
      }
    })();
  }, []);

  return <ResultsList results={results} error={error} />;
}

// Маршрут '/results/:id': деталі одного результату (id береться з params).
function ResultDetailPage({ params }) {
  const [result, setResult] = useState(undefined); // undefined: завантаження, null: не знайдено
  const [error, setError] = useState('');

  useEffect(() => {
    const id = Number(params.id);
    if (!Number.isInteger(id)) {
      setResult(null);
      return;
    }
    (async () => {
      try {
        setResult((await getItem(id)) || null);
      } catch (err) {
        console.error('Не вдалося прочитати результат:', err);
        setError('Не вдалося прочитати результат зі сховища.');
      }
    })();
  }, [params.id]);

  return (
    <section className="page-card">
      {error && <p className="status status-error" role="alert">{error}</p>}
      {!error && result === undefined && <p className="status">Завантаження…</p>}
      {result === null && (
        <>
          <h2 className="start-title">Результат не знайдено</h2>
          <p className="question-text">Запису №{params.id} немає в історії.</p>
        </>
      )}
      {result && (
        <>
          <h2 className="start-title">Спроба №{result.id}</h2>
          <p className="question-text">Дата: {new Date(result.date).toLocaleString('uk-UA')}</p>
          <p className="question-text">
            Результат: {result.score} з {result.total} ({Math.round((result.score / result.total) * 100)}%)
          </p>
        </>
      )}
      <a href="#/results" data-link className="action-btn">До історії результатів</a>
    </section>
  );
}

// Сторінка «Не знайдено»: показується, коли matchRoute() повернула null.
function NotFoundPage({ path }) {
  return (
    <section className="page-card">
      <h2 className="start-title">Сторінку не знайдено</h2>
      <p className="question-text">Маршруту {path} не існує.</p>
      <a href="#/" data-link className="action-btn">На головну</a>
    </section>
  );
}

// ---------- Маршрутизація ----------

// Таблиця маршрутів (hash-based): шлях, заголовок вкладки, view-компонент.
// '/results/:id' містить параметр, який matchRoute() витягує зі шляху.
const routes = [
  { path: '/',            title: 'Вікторина',           view: StartPage },
  { path: '/quiz',        title: 'Питання',             view: QuizPage },
  { path: '/results',     title: 'Історія результатів', view: ResultsPage },
  { path: '/results/:id', title: 'Деталі результату',   view: ResultDetailPage }
];

// Порівнює шлях із патернами; повертає { route, params } або null.
function matchRoute(path) {
  for (const route of routes) {
    const keys = [];
    const pattern = route.path.replace(/:([^/]+)/g, (_, key) => {
      keys.push(key);
      return '([^/]+)';
    });
    const match = new RegExp('^' + pattern + '$').exec(path);
    if (match) {
      const params = {};
      keys.forEach((key, i) => { params[key] = decodeURIComponent(match[i + 1]); });
      return { route, params };
    }
  }
  return null;
}

// Кореневий компонент: стежить за зміною хеша й показує відповідну сторінку.
function Root() {
  const [path, setPath] = useState(getPath);
  const [category, setCategory] = useState('');
  const [ready, setReady] = useState(false);

  // Одноразова міграція localStorage -> IndexedDB перед першим показом сторінок.
  useEffect(() => {
    migrateFromLocalStorage()
      .catch(err => console.error('Міграція з localStorage не вдалася:', err))
      .finally(() => setReady(true));
  }, []);

  // Кнопки «назад»/«вперед» і навігація змінюють хеш: перемальовуємо сторінку.
  useEffect(() => {
    const onHashChange = () => setPath(getPath());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const match = matchRoute(path);

  useEffect(() => {
    document.title = match ? match.route.title : 'Не знайдено';
    window.scrollTo(0, 0);
  }, [path]);

  if (!ready) return <p className="status">Завантаження…</p>;
  if (!match) return <NotFoundPage path={path} />;

  const View = match.route.view;
  return <View key={path} params={match.params} category={category} onCategoryChange={setCategory} />;
}

ReactDOM.createRoot(document.getElementById('app')).render(<Root />);