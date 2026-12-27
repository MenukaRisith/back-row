// Used by the server to charge and by the browser to preview, so the two totals cannot disagree.
export const ROWS = 'ABCDEFGH';
export const SEATS_PER_ROW = 12;
export const VIP_ROWS = 'GH';
export const VIP_EXTRA = 600;
export const MAX_SEATS = 8;
export const TICKET_TYPES = { adult: 1, child: 0.6 };

export const isSeat = (seat) => {
  const match = /^([A-H])([1-9]\d?)$/.exec(seat);
  return Boolean(match) && Number(match[2]) <= SEATS_PER_ROW;
};

export const isVip = (seat) => VIP_ROWS.includes(seat[0]);

export const seatPrice = (basePrice, seat, type) =>
  Math.round((basePrice * TICKET_TYPES[type]) / 10) * 10 + (isVip(seat) ? VIP_EXTRA : 0);

export const totalPrice = (basePrice, tickets) =>
  tickets.reduce((sum, { seat, type }) => sum + seatPrice(basePrice, seat, type), 0);
