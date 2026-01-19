import './style.css'

const STORAGE_KEY = 'flashcards-v1'
const PAGE_SIZE = 10

const loadCards = () => {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    return saved ? JSON.parse(saved) : []
  } catch (err) {
    console.warn('Could not read saved cards', err)
    return []
  }
}

const saveCards = (cards) => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cards))
  } catch (err) {
    console.warn('Could not save cards', err)
  }
}

const newId = () =>
  typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`

const state = {
  cards: loadCards(),
  editingId: null,
  session: null,
  currentTab: 'create',
  page: 1,
}

const app = document.querySelector('#app')

app.innerHTML = `
  <header class="top-bar">
    <div class="brand">Pocket Flashcards</div>
    <div class="meta">Saved locally on this device</div>
  </header>

  <div class="tabs" id="tab-bar">
    <button class="tab active" data-tab-button="create">Create</button>
    <button class="tab" data-tab-button="library">Library</button>
    <button class="tab" data-tab-button="study">Study</button>
  </div>

  <main class="layout">
    <section class="panel tab-panel active" data-tab="create">
      <div class="panel-head">
        <div>
          <p class="eyebrow">Create</p>
          <h2>New card</h2>
          <p class="muted">Two sides, up to 150 characters each. Text wraps automatically.</p>
        </div>
        <div class="chip">iOS friendly</div>
      </div>
      <form id="card-form" class="card-form">
        <label class="field">
          <span>Front</span>
          <textarea id="front" name="front" maxlength="150" rows="3" required placeholder="Term, prompt, or question..."></textarea>
        </label>
        <label class="field">
          <span>Back</span>
          <textarea id="back" name="back" maxlength="150" rows="3" required placeholder="Answer or explanation..."></textarea>
        </label>
        <div class="form-actions">
          <div class="char-hint">150 character limit per side</div>
          <div class="button-row">
            <button type="button" id="cancel-edit" class="ghost" hidden>Cancel edit</button>
            <button type="submit" class="primary" id="save-card">Save card</button>
          </div>
        </div>
      </form>
    </section>

    <section class="panel tab-panel" data-tab="library">
      <div class="panel-head">
        <div>
          <p class="eyebrow">Library</p>
          <h2>Your cards</h2>
          <p class="muted">Tap to edit. Delete removes it immediately.</p>
        </div>
        <div class="count" id="card-count">0</div>
      </div>
      <div class="library-actions">
        <button type="button" id="export-csv" class="ghost">Export CSV</button>
        <div class="import-group">
          <button type="button" id="import-csv" class="ghost">Import CSV</button>
          <input type="file" id="import-file" accept=".csv,text/csv" hidden />
          <span class="muted small">Columns: front, back (headers optional)</span>
        </div>
      </div>
      <div id="card-list" class="card-list"></div>
      <div class="pagination" id="card-pagination"></div>
    </section>

    <section class="panel tab-panel" data-tab="study">
      <div class="panel-head">
        <div>
          <p class="eyebrow">Study</p>
          <h2>Practice mode</h2>
          <p class="muted">Choose the side to show first. Cards are shuffled every run.</p>
        </div>
      </div>

      <div class="session-controls">
        <div class="side-choice">
          <label><input type="radio" name="startSide" value="front" checked /> Show fronts first</label>
          <label><input type="radio" name="startSide" value="back" /> Show backs first</label>
        </div>
        <button id="start-session" class="primary" type="button">Start randomized session</button>
      </div>

      <div class="viewer" id="viewer">
        <div class="viewer-meta">
          <span id="viewer-status" class="muted">No session yet</span>
          <span id="viewer-progress" class="muted"></span>
        </div>
        <div class="flashcard" id="viewer-card">
          <div class="face-label" id="face-label">Side</div>
          <div class="face-text" id="face-text">Add cards to begin.</div>
        </div>
        <div class="viewer-actions">
          <button id="flip" type="button" class="ghost" disabled>Flip</button>
          <button id="next" type="button" class="primary" disabled>Next</button>
        </div>
      </div>
    </section>
  </main>
`

const frontInput = document.querySelector('#front')
const backInput = document.querySelector('#back')
const cardForm = document.querySelector('#card-form')
const saveButton = document.querySelector('#save-card')
const cancelEdit = document.querySelector('#cancel-edit')
const cardList = document.querySelector('#card-list')
const cardCount = document.querySelector('#card-count')
const pagination = document.querySelector('#card-pagination')
const exportBtn = document.querySelector('#export-csv')
const importBtn = document.querySelector('#import-csv')
const importInput = document.querySelector('#import-file')
const startSessionBtn = document.querySelector('#start-session')
const flipBtn = document.querySelector('#flip')
const nextBtn = document.querySelector('#next')
const faceText = document.querySelector('#face-text')
const faceLabel = document.querySelector('#face-label')
const viewerStatus = document.querySelector('#viewer-status')
const viewerProgress = document.querySelector('#viewer-progress')
const tabBar = document.querySelector('#tab-bar')
const tabButtons = document.querySelectorAll('[data-tab-button]')
const tabPanels = document.querySelectorAll('.tab-panel')

const shuffle = (items) => {
  const arr = [...items]
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[arr[i], arr[j]] = [arr[j], arr[i]]
  }
  return arr
}

const resetForm = () => {
  state.editingId = null
  cardForm.reset()
  cancelEdit.hidden = true
  saveButton.textContent = 'Save card'
}

const renderCards = () => {
  cardCount.textContent = state.cards.length
  if (state.cards.length === 0) {
    cardList.innerHTML = '<p class="muted">No cards yet. Add a couple to get started.</p>'
    pagination.innerHTML = ''
    return
  }
  const totalPages = Math.max(1, Math.ceil(state.cards.length / PAGE_SIZE))
  if (state.page > totalPages) state.page = totalPages

  const start = (state.page - 1) * PAGE_SIZE
  const currentPageCards = state.cards.slice(start, start + PAGE_SIZE)

  cardList.innerHTML = currentPageCards
    .map(
      (card) => `
        <article class="list-card" data-id="${card.id}">
          <div class="list-text">
            <div class="line"><span class="pill">Front</span> ${card.front || '—'}</div>
            <div class="line"><span class="pill subtle">Back</span> ${card.back || '—'}</div>
          </div>
          <div class="list-actions">
            <button data-action="edit" type="button" class="ghost">Edit</button>
            <button data-action="delete" type="button" class="danger">Delete</button>
          </div>
        </article>
      `
    )
    .join('')

  pagination.innerHTML = `
    <div class="pager">
      <button type="button" data-page="prev" class="ghost" ${state.page === 1 ? 'disabled' : ''}>Prev</button>
      <span class="pager-status">Page ${state.page} of ${totalPages}</span>
      <button type="button" data-page="next" class="ghost" ${state.page >= totalPages ? 'disabled' : ''}>Next</button>
    </div>
  `
}

const renderViewer = () => {
  const session = state.session
  const hasSession = Boolean(session && session.order.length)

  flipBtn.disabled = !hasSession
  nextBtn.disabled = !hasSession

  if (!hasSession) {
    viewerStatus.textContent = 'No session yet'
    viewerProgress.textContent = ''
    faceLabel.textContent = 'Side'
    faceText.textContent = state.cards.length ? 'Start a session to study.' : 'Add cards to begin.'
    return
  }

  const current = session.order[session.index]
  const visibleSide = session.showingPrimary
    ? session.primarySide
    : session.primarySide === 'front'
      ? 'back'
      : 'front'

  const text = visibleSide === 'front' ? current.front : current.back
  faceLabel.textContent = visibleSide === 'front' ? 'Front' : 'Back'
  faceText.textContent = text || 'No text on this side yet.'
  viewerStatus.textContent = `${session.primarySide === 'front' ? 'Fronts' : 'Backs'} shown first`
  viewerProgress.textContent = `${session.index + 1} / ${session.order.length}`
}

cardForm.addEventListener('submit', (event) => {
  event.preventDefault()
  const front = frontInput.value.trim()
  const back = backInput.value.trim()
  if (!front || !back) return

  if (state.editingId) {
    state.cards = state.cards.map((card) =>
      card.id === state.editingId ? { ...card, front, back } : card
    )
  } else {
    state.cards = [...state.cards, { id: newId(), front, back }]
    state.page = Math.max(1, Math.ceil(state.cards.length / PAGE_SIZE))
  }

  saveCards(state.cards)
  resetForm()
  renderCards()
})

cancelEdit.addEventListener('click', () => {
  resetForm()
})

cardList.addEventListener('click', (event) => {
  const target = event.target
  const action = target.dataset.action
  if (!action) return

  const cardEl = target.closest('[data-id]')
  if (!cardEl) return
  const { id } = cardEl.dataset

  if (action === 'delete') {
    state.cards = state.cards.filter((card) => card.id !== id)
    saveCards(state.cards)
    if (state.session) {
      state.session.order = state.session.order.filter((card) => card.id !== id)
      if (state.session.order.length === 0) state.session = null
      else if (state.session.index >= state.session.order.length) state.session.index = 0
    }
    const totalPages = Math.max(1, Math.ceil(Math.max(state.cards.length, 1) / PAGE_SIZE))
    if (state.page > totalPages) state.page = totalPages
    renderCards()
    renderViewer()
    return
  }

  if (action === 'edit') {
    const card = state.cards.find((c) => c.id === id)
    if (!card) return
    state.editingId = id
    frontInput.value = card.front
    backInput.value = card.back
    saveButton.textContent = 'Update card'
    cancelEdit.hidden = false
    frontInput.focus()
  }
})

startSessionBtn.addEventListener('click', () => {
  if (!state.cards.length) {
    viewerStatus.textContent = 'Add at least one card to start.'
    return
  }
  const startSide = document.querySelector('input[name="startSide"]:checked')?.value || 'front'
  state.session = {
    order: shuffle(state.cards),
    index: 0,
    primarySide: startSide,
    showingPrimary: true,
  }
  renderViewer()
})

flipBtn.addEventListener('click', () => {
  if (!state.session) return
  state.session.showingPrimary = !state.session.showingPrimary
  renderViewer()
})

nextBtn.addEventListener('click', () => {
  if (!state.session) return
  state.session.index = (state.session.index + 1) % state.session.order.length
  state.session.showingPrimary = true
  renderViewer()
})

pagination.addEventListener('click', (event) => {
  const action = event.target.dataset.page
  if (!action) return
  const totalPages = Math.max(1, Math.ceil(Math.max(state.cards.length, 1) / PAGE_SIZE))
  if (action === 'prev' && state.page > 1) state.page -= 1
  if (action === 'next' && state.page < totalPages) state.page += 1
  renderCards()
})

const setTab = (tab) => {
  state.currentTab = tab
  tabButtons.forEach((btn) => btn.classList.toggle('active', btn.dataset.tabButton === tab))
  tabPanels.forEach((panel) => panel.classList.toggle('active', panel.dataset.tab === tab))
}

tabBar.addEventListener('click', (event) => {
  const btn = event.target.closest('[data-tab-button]')
  if (!btn) return
  setTab(btn.dataset.tabButton)
})

const toCsvValue = (value) => {
  const escaped = (value || '').replace(/"/g, '""')
  return `"${escaped}"`
}

exportBtn.addEventListener('click', () => {
  if (!state.cards.length) return
  const header = 'front,back'
  const rows = state.cards.map((c) => `${toCsvValue(c.front)},${toCsvValue(c.back)}`)
  const csv = [header, ...rows].join('\n')
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = 'flashcards.csv'
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
})

const parseCsv = (text) => {
  const lines = text.split(/\r?\n/).filter((line) => line.trim().length > 0)
  if (!lines.length) return []
  const maybeHeader = lines[0].toLowerCase().replace(/\s+/g, '')
  const startIndex = maybeHeader === 'front,back' ? 1 : 0
  const entries = []

  for (let i = startIndex; i < lines.length; i += 1) {
    const line = lines[i]
    const match = line.match(/(^|,)\s*("([^"]|"")*"|[^,]*)/g)
    if (!match) continue
    const values = match
      .map((part) => part.replace(/^,/, ''))
      .map((part) => {
        const trimmed = part.trim()
        if (trimmed.startsWith('"') && trimmed.endsWith('"')) {
          return trimmed.slice(1, -1).replace(/""/g, '"')
        }
        return trimmed
      })
    const front = (values[0] || '').slice(0, 150).trim()
    const back = (values[1] || '').slice(0, 150).trim()
    if (front && back) entries.push({ front, back })
  }
  return entries
}

importBtn.addEventListener('click', () => {
  importInput.value = ''
  importInput.click()
})

importInput.addEventListener('change', (event) => {
  const file = event.target.files?.[0]
  if (!file) return
  const reader = new FileReader()
  reader.onload = (e) => {
    const text = e.target?.result
    if (typeof text !== 'string') return
    const entries = parseCsv(text)
    if (!entries.length) return
    const newCards = entries.map((entry) => ({ id: newId(), ...entry }))
    state.cards = [...state.cards, ...newCards]
    state.page = Math.max(1, Math.ceil(state.cards.length / PAGE_SIZE))
    saveCards(state.cards)
    renderCards()
  }
  reader.readAsText(file)
})

renderCards()
renderViewer()
setTab(state.currentTab)
