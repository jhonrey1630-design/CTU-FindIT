export type ItemKind = 'lost' | 'found'
export type ItemState = 'open' | 'claimed'

export type StudentUser = {
  fullName: string
  studentId: string
  email: string
  password: string
}

export type CampusItem = {
  id: string
  title: string
  category: string
  location: string
  dateReported: string
  details: string
  kind: ItemKind
  state: ItemState
  reportedBy: string
  claimedBy?: string
}

const USERS_KEY = 'ctuFindITUsers'
const CURRENT_USER_KEY = 'ctuFindITCurrentUser'
const ITEMS_KEY = 'ctuFindITItems'

// --- User / Account Helpers ---

export function getUsers(): StudentUser[] {
  const saved = localStorage.getItem(USERS_KEY)
  if (!saved) return []
  try {
    return JSON.parse(saved)
  } catch {
    return []
  }
}

export function saveUsers(users: StudentUser[]): void {
  localStorage.setItem(USERS_KEY, JSON.stringify(users))
}

export function registerStudent(
  fullName: string,
  studentId: string,
  email: string,
  password: string
): { ok: boolean; message: string } {
  const cleanName = fullName.trim()
  const cleanStudentId = studentId.trim()
  const cleanEmail = email.trim().toLowerCase()

  if (!cleanName || !cleanStudentId || !cleanEmail || !password) {
    return { ok: false, message: 'Please fill out all fields.' }
  }

  const users = getUsers()
  const alreadyExists = users.some((u) => u.email === cleanEmail)
  if (alreadyExists) {
    return { ok: false, message: 'This email is already registered.' }
  }

  const newUser: StudentUser = {
    fullName: cleanName,
    studentId: cleanStudentId,
    email: cleanEmail,
    password,
  }

  users.push(newUser)
  saveUsers(users)
  setCurrentUser(newUser)

  return { ok: true, message: 'Account created!' }
}

export function loginStudent(
  email: string,
  password: string
): { ok: boolean; message: string; user?: StudentUser } {
  const cleanEmail = email.trim().toLowerCase()
  const users = getUsers()

  const foundUser = users.find(
    (u) => u.email === cleanEmail && u.password === password
  )

  if (!foundUser) {
    return { ok: false, message: 'Wrong email or password.' }
  }

  setCurrentUser(foundUser)
  return { ok: true, message: 'Welcome back!', user: foundUser }
}

export function setCurrentUser(user: StudentUser): void {
  localStorage.setItem(CURRENT_USER_KEY, JSON.stringify(user))
}

export function getCurrentUser(): StudentUser | null {
  const saved = localStorage.getItem(CURRENT_USER_KEY)
  if (!saved) return null
  try {
    return JSON.parse(saved)
  } catch {
    return null
  }
}

export function logoutStudent(): void {
  localStorage.removeItem(CURRENT_USER_KEY)
}

// --- Lost & Found Item Helpers ---

export function getItems(): CampusItem[] {
  const saved = localStorage.getItem(ITEMS_KEY)
  if (!saved) return []
  try {
    return JSON.parse(saved)
  } catch {
    return []
  }
}

export function saveItems(items: CampusItem[]): void {
  localStorage.setItem(ITEMS_KEY, JSON.stringify(items))
}

export function addItem(input: {
  title: string
  category: string
  location: string
  dateReported: string
  details: string
  kind: ItemKind
  reportedBy: string
}): { ok: boolean; message: string } {
  if (!input.title.trim() || !input.location.trim()) {
    return { ok: false, message: 'Item name and campus location are required.' }
  }

  const items = getItems()
  const newItem: CampusItem = {
    id: String(Date.now()),
    title: input.title.trim(),
    category: input.category.trim() || 'Others',
    location: input.location.trim(),
    dateReported: input.dateReported || new Date().toISOString().slice(0, 10),
    details: input.details.trim(),
    kind: input.kind,
    state: 'open',
    reportedBy: input.reportedBy.trim().toLowerCase() || 'student@ctu.edu.ph',
  }

  items.unshift(newItem)
  saveItems(items)
  return { ok: true, message: 'Item posted!' }
}

export function claimItem(itemId: string, claimedBy: string): void {
  const items = getItems()
  const updated = items.map((item) => {
    if (item.id === itemId) {
      return {
        ...item,
        state: 'claimed' as const,
        claimedBy: claimedBy.trim().toLowerCase(),
      }
    }
    return item
  })
  saveItems(updated)
}

export function removeItem(itemId: string): void {
  const items = getItems().filter((item) => item.id !== itemId)
  saveItems(items)
}