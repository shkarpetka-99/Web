## Безпека

- **XSS.** Пошук innerHTML/dangerouslySetInnerHTML у поточному коді нічого не знайшов:
  текст питань і відповідей (у т.ч. із зовнішнього API) виводиться через JSX, який екранує значення. Вразливий варіант (dangerouslySetInnerHTML + дані з HTML-сутностями) відтворено навмисно, підтверджено alert('XSS') і усунуто поверненням до `{question}`.
- **Сервер.** Прибрано заголовок X-Powered-By, додано X-Content-Type-Options: nosniff? X-Frame-Options: DENY, Referrer-Policy: no-referrer.
- **Сховища.** IndexedDB `results` (id, date, score, total) не містить чутливих даних. Після міграції дублікат localStorage `quizResults` видаляється.
- **Секрети.** Ключів і паролів у коді немає.
- **HTTPS.** Для майбутнього розгортання обрано платформу, яка підтримує Node js-сервери та HTTPS (Render або Railway). На момент перевірки застосунок працює локально, тому публічне HTTPS-з'єднання не налаштовано.