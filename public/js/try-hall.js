const noHall = { showFilm() {}, paintSeats() {}, look() {}, close() {} };

// Booking has to work without 3D. If the library or WebGL is missing, the flat picture stays.
export async function tryHall(canvas, options) {
  try {
    const { createHall } = await import('./hall.js');
    if (!canvas.isConnected) return noHall; // the visitor has already moved on
    const hall = createHall(canvas, options);
    canvas.parentElement.classList.add('has-3d');
    return hall;
  } catch {
    return noHall;
  }
}
