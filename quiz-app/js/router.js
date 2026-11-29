// Поточний шлях із location.hash: '#/results/3' -> '/results/3'; порожній хеш -> '/'.
function getPath() {
  const path = location.hash.replace(/^#/, '');
  return path === '' ? '/' : path;
}

// Клієнтський перехід: зміна хеша додає запис в історію й викликає hashchange,
// сторінка при цьому не перезавантажується.
function navigate(path) {
  location.hash = path;
}

// Перехоплення кліків по всіх посиланнях з data-link (меню та картки).
document.addEventListener('click', (event) => {
  if (event.metaKey || event.ctrlKey) return;
  const link = event.target.closest('a[data-link]');
  if (!link) return;
  event.preventDefault();
  navigate(link.getAttribute('href').replace(/^#/, ''));
});