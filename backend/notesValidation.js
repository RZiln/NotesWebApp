class NotesError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function isValidNoteId(id) {
  if (!/^(0|-?[1-9]\d{0,18})$/.test(id)) {
    return false;
  }
  const number = BigInt(id);
  return number >= -9223372036854775808n && number <= 9223372036854775807n;
}

function readPageNumber(value, defaultValue, min, max) {
  if (value === undefined) {
    return defaultValue;
  }
  if (typeof value === 'string' && /^\d+$/.test(value)) {
    const number = Number(value);
    if (number >= min && number <= max) {
      return number;
    }
  }
  throw new NotesError(400, 'Limit must be 1 to 100 and offset must be 0 to 2147483647.');
}

function isValidText(text, maxLength) {
  return typeof text === 'string'
    && text.isWellFormed()
    && !text.includes('\0')
    && Array.from(text).length <= maxLength;
}

function validateNote(body, isNew) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new NotesError(400, 'Send a JSON note object.');
  }

  const fields = Object.keys(body);
  if (!fields.length || fields.some(field => field !== 'title' && field !== 'content')) {
    throw new NotesError(400, 'Provide only title and content fields.');
  }

  const note = { ...body };
  if (isNew || fields.includes('title')) {
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    if (!title || !isValidText(title, 200)) {
      throw new NotesError(400, 'Title must contain 1 to 200 valid characters.');
    }
    note.title = title;
  }

  if (fields.includes('content') && !isValidText(body.content, 50000)) {
    throw new NotesError(400, 'Content must be a string of up to 50,000 valid characters.');
  }
  if (isNew) {
    note.content ??= '';
  }
  return note;
}

module.exports = { NotesError, isValidNoteId, readPageNumber, validateNote };
