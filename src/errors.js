export class HttpError extends Error {
  constructor(status, message, details = {}) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export function text(value, label, max) {
  const clean = typeof value === 'string' ? value.trim() : '';
  if (!clean) throw new HttpError(400, `${label} is missing.`);
  if (clean.length > max) throw new HttpError(400, `${label} can be up to ${max} characters.`);
  return clean;
}

export function integer(value, label, min, max) {
  const number = Number(value);
  if (!Number.isInteger(number) || number < min || number > max) {
    throw new HttpError(400, `${label} must be a whole number from ${min} to ${max}.`);
  }
  return number;
}
