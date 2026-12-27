// Runs before the page is drawn, so it never flashes in the wrong theme.
document.documentElement.dataset.lights =
  localStorage.getItem('lights') ?? (matchMedia('(prefers-color-scheme: dark)').matches ? 'down' : 'up');
