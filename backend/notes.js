const express = require('express');

const router = express.Router();
const supabaseKey = process.env.SUPABASE_PUBLISHABLE_KEY;
const supabaseUrl = URL.parse(process.env.SUPABASE_URL || '');
const invalidToken = 'A valid Supabase access token is required.';

// Return the database ID as text so large IDs don't get rounded by JavaScript.
const noteFields = 'id:"notes id"::text,title,content,created_at,updated_at';

class NotesError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

class SupabaseError extends NotesError {
  constructor(response, body) {
    super(response.status, `Supabase returned HTTP ${response.status}`);
    this.headers = response.headers;
    this.body = body;
  }
}

router.use((req, res, next) => {
  res.set('Cache-Control', 'no-store');
  const token = /^Bearer [\w-]+\.([\w-]+)\.[\w-]+$/i.exec(req.get('Authorization') || '');

  // Supabase verifies the signature and expiration. Only user tokens are forwarded.
  let claims;
  if (token) {
    try {
      const payload = Buffer.from(token[1], 'base64url').toString('utf8');
      claims = JSON.parse(payload);
    } catch {
      throw new NotesError(401, invalidToken);
    }
  }
  if (claims?.role !== 'authenticated') {
    throw new NotesError(401, invalidToken);
  }
  next();
});

router.use(express.json({ limit: '1mb' }));

router.param('id', (req, res, next, id) => {
  if (/^(0|-?[1-9]\d{0,18})$/.test(id)) {
    const number = BigInt(id);
    if (number >= -9223372036854775808n && number <= 9223372036854775807n) {
      return next();
    }
  }
  throw new NotesError(400, 'Note ID must be a 64-bit integer.');
});

router.get('/', async (req, res) => {
  const { limit, offset } = req.query;
  const notes = await queryNotes(req, {
    order: 'created_at.desc.nullslast,"notes id".desc',
    limit: readPageNumber(limit, 50, 1, 100),
    offset: readPageNumber(offset, 0, 0, 2147483647),
  });
  res.json(notes);
});

router.post('/', async (req, res) => {
  const note = validateNote(req.body, true);
  const notes = await queryNotes(req, {}, note);
  if (notes.length !== 1) {
    throw new NotesError(502, 'Notes storage did not return the created note.');
  }
  const [createdNote] = notes;
  res.location(`${req.baseUrl}/${createdNote.id}`).status(201).json(createdNote);
});

router.get('/:id', async (req, res) => {
  res.json(await queryNoteById(req));
});

router.patch('/:id', async (req, res) => {
  const changes = validateNote(req.body, false);
  res.json(await queryNoteById(req, changes));
});

router.delete('/:id', async (req, res) => {
  await queryNoteById(req);
  res.status(204).end();
});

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

async function queryNoteById(req, changes) {
  const notes = await queryNotes(req, { 'notes id': 'eq.' + req.params.id }, changes);
  if (!notes.length) {
    throw new NotesError(404, 'Note not found.');
  }
  return notes[0];
}

async function queryNotes(req, filters, note) {
  if (!['https:', 'http:'].includes(supabaseUrl?.protocol) || !supabaseKey?.startsWith('sb_publishable_')) {
    throw new NotesError(503, 'Notes storage is not configured.');
  }

  const url = new URL('/rest/v1/notes', supabaseUrl);
  url.search = new URLSearchParams({ select: noteFields, ...filters });
  const method = req.method === 'HEAD' ? 'GET' : req.method;
  const headers = {
    apikey: supabaseKey,
    Authorization: req.get('Authorization'),
    Accept: 'application/json',
  };
  if (method !== 'GET') {
    headers.Prefer = 'return=representation';
  }
  if (note) {
    headers['Content-Type'] = 'application/json';
  }

  try {
    const response = await fetch(url, {
      method,
      headers,
      body: JSON.stringify(note),
      redirect: 'error',
      signal: AbortSignal.timeout(8000),
    });

    if (!response.ok) {
      throw new SupabaseError(response, Buffer.from(await response.arrayBuffer()));
    }

    const notes = await response.json();
    if (!Array.isArray(notes)) {
      throw new Error('Supabase returned an invalid notes response');
    }
    return notes;
  } catch (error) {
    if (error instanceof NotesError) {
      throw error;
    }
    console.error('Notes storage request failed:', error.message);
    throw new NotesError(502, 'Notes storage is unavailable.');
  }
}

const requestErrors = new Map([
  [400, 'Invalid request.'],
  [413, 'Note payload is too large.'],
  [415, 'Unsupported request encoding.'],
]);

router.use((error, req, res, next) => {
  const { status } = error;
  const message = error instanceof NotesError ? error.message : requestErrors.get(status);
  if (!message) {
    return next(error);
  }

  const upstreamHeaders = error instanceof SupabaseError ? error.headers : null;
  const challenge = upstreamHeaders?.get('WWW-Authenticate');
  if (challenge || status === 401) {
    res.set('WWW-Authenticate', challenge || 'Bearer');
  }
  if (upstreamHeaders) {
    for (const name of ['Content-Type', 'Retry-After']) {
      const value = upstreamHeaders.get(name);
      if (value) res.set(name, value);
    }
    return res.status(status).end(error.body);
  }
  res.status(status).json({ error: message });
});

module.exports = router;
