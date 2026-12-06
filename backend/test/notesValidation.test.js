// DI Sukure sita
const assert = require('node:assert/strict');
const { describe, test } = require('node:test');
const { isValidNoteId, readPageNumber, validateNote } = require('../notesValidation');

describe('note IDs', () => {
  test('accepts zero and the signed 64-bit endpoints', () => {
    for (const id of ['0', '9223372036854775807', '-9223372036854775808']) {
      assert.equal(isValidNoteId(id), true, id);
    }
  });

  test('rejects IDs outside the signed 64-bit range', () => {
    for (const id of ['9223372036854775808', '-9223372036854775809']) {
      assert.equal(isValidNoteId(id), false, id);
    }
  });

  test('rejects noncanonical integer strings', () => {
    for (const id of ['01', '-0', '+1', '1.5', '1e2', ' 1', 'abc']) {
      assert.equal(isValidNoteId(id), false, id);
    }
  });
});

describe('pagination', () => {
  const invalidPage = {
    status: 400,
    message: 'Limit must be 1 to 100 and offset must be 0 to 2147483647.',
  };

  test('uses the supplied defaults for omitted values', () => {
    assert.equal(readPageNumber(undefined, 50, 1, 100), 50);
    assert.equal(readPageNumber(undefined, 0, 0, 2147483647), 0);
  });

  test('accepts the inclusive limits for each parameter', () => {
    assert.equal(readPageNumber('1', 50, 1, 100), 1);
    assert.equal(readPageNumber('100', 50, 1, 100), 100);
    assert.equal(readPageNumber('0', 0, 0, 2147483647), 0);
    assert.equal(readPageNumber('2147483647', 0, 0, 2147483647), 2147483647);
  });

  test('rejects malformed, repeated, and out-of-range values', () => {
    for (const limit of ['', '0', '101', '1.5', '1e2', ['10', '20']]) {
      assert.throws(() => readPageNumber(limit, 50, 1, 100), invalidPage, JSON.stringify(limit));
    }
    for (const offset of ['-1', '2147483648']) {
      assert.throws(() => readPageNumber(offset, 0, 0, 2147483647), invalidPage, offset);
    }
  });
});

describe('note payloads', () => {
  const invalidTitle = { status: 400, message: 'Title must contain 1 to 200 valid characters.' };
  const invalidContent = { status: 400, message: 'Content must be a string of up to 50,000 valid characters.' };

  test('trims a new title and defaults omitted content', () => {
    const body = { title: '  Weekend plans  ' };

    assert.deepEqual(validateNote(body, true), { title: 'Weekend plans', content: '' });
    assert.deepEqual(body, { title: '  Weekend plans  ' });
  });

  test('keeps omitted fields and content whitespace intact on partial updates', () => {
    assert.deepEqual(validateNote({ title: '  New title  ' }, false), { title: 'New title' });
    assert.deepEqual(validateNote({ content: '  First line\n' }, false), { content: '  First line\n' });
    assert.deepEqual(validateNote({ content: '' }, false), { content: '' });
  });

  test('requires a title on creation and rejects blank or non-string titles', () => {
    assert.throws(() => validateNote({ content: 'Draft' }, true), invalidTitle);
    assert.throws(() => validateNote({ title: ' \t ' }, true), invalidTitle);
    assert.throws(() => validateNote({ title: 42 }, false), invalidTitle);
  });

  test('rejects non-objects, empty bodies, and unexpected fields', () => {
    for (const body of [undefined, null, 'Draft', []]) {
      assert.throws(() => validateNote(body, true), { status: 400, message: 'Send a JSON note object.' });
    }
    for (const body of [{}, { title: 'Draft', category: 'Work' }]) {
      assert.throws(() => validateNote(body, false), { status: 400, message: 'Provide only title and content fields.' });
    }
  });

  test('counts Unicode code points at the title and content limits', () => {
    const symbol = '\u{1F4DD}';
    const title = symbol.repeat(200);
    const content = symbol.repeat(50000);

    assert.deepEqual(validateNote({ title, content }, true), { title, content });
    assert.throws(() => validateNote({ title: title + symbol }, true), invalidTitle);
    assert.throws(() => validateNote({ content: content + symbol }, false), invalidContent);
  });

  test('rejects null bytes, unpaired surrogates, and non-string content', () => {
    for (const text of ['Draft\0', '\uD800']) {
      assert.throws(() => validateNote({ title: text }, true), invalidTitle);
      assert.throws(() => validateNote({ content: text }, false), invalidContent);
    }
    assert.throws(() => validateNote({ title: 'Draft', content: null }, true), invalidContent);
  });
});
