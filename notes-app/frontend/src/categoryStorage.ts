function categoryPrefix(userId: string) {
  return `notes-app:categories:${userId}:`
}

function noteCategoryPrefix(userId: string) {
  return `notes-app:note-categories:${userId}:`
}

export function loadCategories(userId: string) {
  const prefix = categoryPrefix(userId)
  try {
    return Object.keys(window.localStorage)
      .filter(key => key.startsWith(prefix))
      .map(key => key.slice(prefix.length))
      .sort()
  } catch {
    return []
  }
}

export function saveCategory(userId: string, name: string) {
  const key = categoryPrefix(userId) + name
  try {
    if (window.localStorage.getItem(key) !== null) {
      return 'A category with this name already exists.'
    }

    window.localStorage.setItem(key, '1')
  } catch {
    return 'Could not save the category in this browser.'
  }
}

export function loadNoteCategories(userId: string) {
  const prefix = noteCategoryPrefix(userId)
  const assignments = new Map<string, string>()
  try {
    const storage = window.localStorage
    for (const key of Object.keys(storage)) {
      if (!key.startsWith(prefix)) continue
      const category = storage.getItem(key)
      if (category) assignments.set(key.slice(prefix.length), category)
    }
  } catch {
    assignments.clear()
  }
  return assignments
}

export function saveNoteCategory(userId: string, noteId: string, category: string) {
  const key = noteCategoryPrefix(userId) + noteId
  if (category) {
    window.localStorage.setItem(key, category)
  } else {
    window.localStorage.removeItem(key)
  }
}
