// DI sukure sita
import assert from 'node:assert/strict'
import { afterEach, beforeEach, test } from 'node:test'
import {
  loadCategories,
  loadNoteCategories,
  saveCategory,
  saveNoteCategory,
} from '../src/categoryStorage.ts'

// Storage keys are enumerable, while the storage methods live on the prototype.
class MemoryStorage {
  getItem(key) {
    return Object.hasOwn(this, key) ? this[key] : null
  }

  setItem(key, value) {
    this[key] = String(value)
  }

  removeItem(key) {
    delete this[key]
  }
}

beforeEach(() => {
  globalThis.window = { localStorage: new MemoryStorage() }
})

afterEach(() => {
  delete globalThis.window
})

test('round-trips saved category names in sorted order for each user', () => {
  assert.equal(saveCategory('alice', 'Work'), undefined)
  assert.equal(saveCategory('alice', 'Ideas: Home'), undefined)
  assert.equal(saveCategory('bob', 'Personal'), undefined)
  saveNoteCategory('alice', '123', 'Work')
  window.localStorage.setItem('unrelated-key', 'unrelated-value')

  assert.deepEqual(loadCategories('alice'), ['Ideas: Home', 'Work'])
  assert.deepEqual(loadCategories('bob'), ['Personal'])
  assert.deepEqual(loadCategories('new-user'), [])
})

test('rejects duplicates within one user while allowing the same name for another', () => {
  assert.equal(saveCategory('alice', 'Work'), undefined)
  assert.equal(saveCategory('alice', 'Work'), 'A category with this name already exists.')
  assert.equal(saveCategory('bob', 'Work'), undefined)

  assert.deepEqual(loadCategories('alice'), ['Work'])
  assert.deepEqual(loadCategories('bob'), ['Work'])
})

test('round-trips note assignments by user and preserves large IDs as strings', () => {
  const noteId = '9223372036854775807'
  saveCategory('alice', 'Work')
  saveNoteCategory('alice', noteId, 'Work')
  saveNoteCategory('alice', '42', 'Ideas')
  saveNoteCategory('bob', noteId, 'Personal')

  assert.deepEqual(loadNoteCategories('alice'), new Map([[noteId, 'Work'], ['42', 'Ideas']]))
  assert.deepEqual(loadNoteCategories('bob'), new Map([[noteId, 'Personal']]))
})

test('reassigns and removes one note category independently of other notes and users', () => {
  saveNoteCategory('alice', '42', 'Work')
  saveNoteCategory('alice', '43', 'Ideas')
  saveNoteCategory('bob', '42', 'Personal')

  saveNoteCategory('alice', '42', 'Ideas')
  assert.equal(loadNoteCategories('alice').get('42'), 'Ideas')

  saveNoteCategory('alice', '42', '')
  assert.deepEqual(loadNoteCategories('alice'), new Map([['43', 'Ideas']]))
  assert.deepEqual(loadNoteCategories('bob'), new Map([['42', 'Personal']]))
})

test('returns empty results when the browser denies access to storage', () => {
  Object.defineProperty(window, 'localStorage', {
    get() {
      throw new DOMException('Storage access denied', 'SecurityError')
    },
  })

  assert.deepEqual(loadCategories('alice'), [])
  assert.deepEqual(loadNoteCategories('alice'), new Map())
})

test('reports write failures to category and note assignment callers', t => {
  const quotaError = new DOMException('Storage is full', 'QuotaExceededError')
  t.mock.method(window.localStorage, 'setItem', () => {
    throw quotaError
  })

  assert.equal(saveCategory('alice', 'Work'), 'Could not save the category in this browser.')
  assert.throws(() => saveNoteCategory('alice', '42', 'Work'), { name: 'QuotaExceededError' })
})
