import { defineStore } from 'pinia'

// Free CV adaptation for visitors without an account (see
// matching/routes/v1/public_cv_routes.py in the API). Nothing is stored on the
// server: the CV file lives only in this tab's memory, and the adapted CV (so
// a reload does not lose the edits) in this tab's sessionStorage.
const STORAGE_KEY = 'bbb_free_cv'

export const useFreeCvStore = defineStore('freeCv', () => {
  // The CV file the visitor chose. Memory only: after signing up it is sent to
  // the account (POST cv/upload) so the profile is filled without re-importing.
  const file = shallowRef(null)
  const offerText = ref('')
  // Title of the offer, when it came from a link (shown on the result page).
  const offerTitle = ref('')
  // The adapted CV, as the API returns it and the visitor edits it.
  const result = ref(null)
  // What the current advice was written for (see `contentKey`).
  const adviceBasis = ref('')
  // Passages the visitor already read and edited (headline, summary): they
  // lose their "reworded by the AI" highlight.
  const reviewed = ref({})
  // Suggestions the visitor ticked, by id (see `suggestions`). Nothing is
  // ticked at first: the CV only takes what the visitor says is true.
  const accepted = ref({})
  // True once the PDF was downloaded (the signup page says so).
  const downloaded = ref(false)
  const status = ref(null)
  const generating = ref(false)

  const dailyLimit = computed(() => status.value?.daily_limit ?? 3)

  async function loadStatus() {
    try {
      status.value = await useApi()('public/cv-adapter/status')
    } catch {
      status.value = null
    }
    return status.value
  }

  // Reads the page behind a link. Throws when the site refuses or the page has
  // no usable offer: the caller then asks the visitor to paste the text.
  async function readOffer(url) {
    const page = await useApi()('public/cv-adapter/offer-from-url', {
      method: 'POST',
      body: { url },
    })
    offerTitle.value = page.title || ''
    return page.text
  }

  // Every line and skill gets a stable id, so a tick keeps pointing at the same
  // line when the visitor adds or deletes others.
  let uidCounter = 0
  function newUid() {
    uidCounter += 1
    return `${Date.now().toString(36)}${uidCounter}`
  }
  function withUids(cv) {
    cv.experiences.forEach((exp) =>
      exp.bullets.forEach((bullet) => {
        if (!bullet.uid) bullet.uid = newUid()
      })
    )
    cv.skills.forEach((skill) => {
      if (!skill.uid) skill.uid = newUid()
    })
    return cv
  }

  async function generate({ cvFile, text, captchaToken }) {
    generating.value = true
    try {
      const body = new FormData()
      body.append('file', cvFile)
      body.append('offer_text', text)
      if (captchaToken) body.append('captcha_token', captchaToken)
      const cv = await useApi()('public/cv-adapter/generate', { method: 'POST', body })
      file.value = cvFile
      offerText.value = text
      result.value = withUids(cv)
      reviewed.value = {}
      accepted.value = {}
      downloaded.value = false
      adviceBasis.value = contentKey(cv)
      persist()
      return cv
    } finally {
      generating.value = false
    }
  }

  // ---- Suggestions ---------------------------------------------------------
  // What the AI proposes, one by one, for the visitor to tick. `result` is the
  // full proposal; the CV that is shown as accepted and printed is `finalCv`.
  const same = (a, b) => norm(a) === norm(b)
  function norm(text) {
    return String(text || '')
      .toLowerCase()
      .replace(/\s+/g, ' ')
      .trim()
  }

  // Ordered as the CV reads (headline, summary, experiences, skills). Each:
  // { id, kind: 'reword' | 'add', section, where, before, after, why }.
  const suggestions = computed(() => {
    const cv = result.value
    if (!cv) return []
    const list = []
    if (cv.headline?.trim() && !same(cv.headline, cv.original_headline)) {
      list.push({
        id: 'headline',
        kind: cv.original_headline?.trim() ? 'reword' : 'add',
        section: 'headline',
        before: cv.original_headline || '',
        after: cv.headline,
        why: '',
      })
    }
    if (cv.summary?.trim() && !same(cv.summary, cv.original_summary)) {
      list.push({
        id: 'summary',
        kind: cv.original_summary?.trim() ? 'reword' : 'add',
        section: 'summary',
        before: cv.original_summary || '',
        after: cv.summary,
        why: (cv.summary_why || '').replace(/^Pourquoi( ce résumé)?\s*:\s*/i, ''),
      })
    }
    cv.experiences.forEach((exp) => {
      exp.bullets.forEach((bullet) => {
        if (!bullet.text.trim()) return
        if (bullet.status === 'modified' && !same(bullet.text, bullet.original_text)) {
          list.push({
            id: `b:${bullet.uid}`,
            kind: 'reword',
            section: 'experience',
            where: [exp.title, exp.company].filter(Boolean).join(' · '),
            before: bullet.original_text || '',
            after: bullet.text,
            why: bullet.why || '',
          })
        } else if (bullet.status === 'added') {
          list.push({
            id: `b:${bullet.uid}`,
            kind: 'add',
            section: 'experience',
            where: [exp.title, exp.company].filter(Boolean).join(' · '),
            before: '',
            after: bullet.text,
            why: bullet.why || '',
          })
        }
      })
    })
    cv.skills.forEach((skill) => {
      if (skill.added && skill.skill.trim()) {
        list.push({
          id: `s:${skill.uid}`,
          kind: 'add',
          section: 'skill',
          before: '',
          after: skill.skill,
          why: '',
        })
      }
    })
    return list
  })

  const suggestionById = computed(() => Object.fromEntries(suggestions.value.map((s) => [s.id, s])))

  const acceptedCount = computed(() => suggestions.value.filter((s) => accepted.value[s.id]).length)

  function toggleSuggestion(id) {
    accepted.value = { ...accepted.value, [id]: !accepted.value[id] }
    persist()
  }
  function acceptSuggestion(id) {
    if (accepted.value[id]) return
    accepted.value = { ...accepted.value, [id]: true }
  }
  // The visitor retyped the headline or the summary. When it was not a
  // suggestion, the new text becomes the CV's own text (no card appears); when
  // it was, the retyped proposal is what they take (the card gets ticked).
  function editHeadline(text) {
    const wasSuggestion = suggestions.value.some((s) => s.id === 'headline')
    result.value.headline = text
    if (wasSuggestion) acceptSuggestion('headline')
    else result.value.original_headline = text
  }
  function editSummary(text) {
    const wasSuggestion = suggestions.value.some((s) => s.id === 'summary')
    result.value.summary = text
    if (wasSuggestion) acceptSuggestion('summary')
    else result.value.original_summary = text
  }
  function addBullet(exp) {
    exp.bullets.push({
      uid: newUid(),
      text: '',
      status: 'unchanged',
      original_text: null,
      why: '',
      context: false,
    })
  }
  function addSkill(label) {
    const clean = label.trim()
    if (!clean) return
    if (result.value.skills.some((s) => s.skill.toLowerCase() === clean.toLowerCase())) return
    result.value.skills.push({ uid: newUid(), skill: clean, added: false, category: '' })
  }

  // Everything ticked, or (when it all is already) nothing.
  function toggleAllSuggestions() {
    const all = acceptedCount.value === suggestions.value.length
    accepted.value = Object.fromEntries(suggestions.value.map((s) => [s.id, !all]))
    persist()
  }

  // The CV with only the ticked suggestions: what is printed. Whatever is not
  // ticked goes back to the candidate's own text (or disappears, for an
  // addition).
  const finalCv = computed(() => {
    const cv = result.value
    if (!cv) return null
    const copy = JSON.parse(JSON.stringify(cv))
    const on = (id) => !!accepted.value[id]
    if (!on('headline')) copy.headline = cv.original_headline || ''
    if (!on('summary')) copy.summary = cv.original_summary || ''
    copy.summary_why = ''
    copy.experiences.forEach((exp) => {
      exp.bullets = exp.bullets
        .map((bullet) => {
          const id = `b:${bullet.uid}`
          if (bullet.status === 'added' && !on(id)) return null
          if (bullet.status === 'modified' && !on(id)) {
            return { ...bullet, text: bullet.original_text || bullet.text, status: 'unchanged' }
          }
          return bullet
        })
        .filter(Boolean)
    })
    copy.skills = copy.skills.filter((skill) => !skill.added || on(`s:${skill.uid}`))
    return copy
  })

  // What the advice depends on: the CV content, ignoring blank rows.
  function contentKey(cv = result.value) {
    if (!cv) return ''
    const clean = cleaned(cv)
    return JSON.stringify([
      clean.headline,
      clean.summary,
      clean.experiences.map((e) => e.bullets.map((b) => b.text)),
      clean.skills.map((s) => s.skill),
      clean.certifications,
      clean.languages,
    ])
  }
  const adviceOutdated = computed(() => !!result.value && contentKey() !== adviceBasis.value)

  // The CV without the blank rows left in the editor (an empty line, skill,
  // formation, certification or language): what is sent for the PDF and advice.
  function cleaned(cv = result.value) {
    const copy = JSON.parse(JSON.stringify(cv))
    copy.experiences.forEach((exp) => {
      exp.bullets = exp.bullets.filter((b) => b.text.trim())
    })
    copy.skills = copy.skills.filter((s) => s.skill.trim())
    copy.formations = copy.formations.filter((f) => f.title.trim())
    copy.languages = copy.languages.filter((l) => l.name.trim())
    copy.certifications = copy.certifications.filter((c) => c.title.trim())
    return copy
  }

  async function refreshAdvice() {
    const basis = contentKey()
    const out = await useApi()('public/cv-adapter/advice', {
      method: 'POST',
      body: { offer_text: offerText.value, cv: cleaned() },
    })
    result.value.advice = out.advice
    adviceBasis.value = basis
    persist()
  }

  // The PDF is rendered from the CV on screen: no new model call.
  async function downloadPdf(template = 'sobre') {
    const blob = await useApi()('public/cv-adapter/pdf', {
      method: 'POST',
      query: { template },
      body: cleaned(finalCv.value),
      responseType: 'blob',
    })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = result.value.filename || 'CV.pdf'
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
    downloaded.value = true
    persist()
  }

  function persist() {
    if (!import.meta.client) return
    try {
      sessionStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          offerText: offerText.value,
          offerTitle: offerTitle.value,
          result: result.value,
          adviceBasis: adviceBasis.value,
          reviewed: reviewed.value,
          accepted: accepted.value,
          downloaded: downloaded.value,
        })
      )
    } catch {
      // Private window or storage blocked: the page just does not survive a reload.
    }
  }

  // Called by the result/signup pages: after a reload the adapted CV is back
  // (the CV file itself is not: signing up then falls back to the normal import).
  function restore() {
    if (!import.meta.client || result.value) return
    try {
      const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY) || 'null')
      if (!saved?.result) return
      offerText.value = saved.offerText || ''
      offerTitle.value = saved.offerTitle || ''
      result.value = withUids(saved.result)
      adviceBasis.value = saved.adviceBasis || contentKey(saved.result)
      reviewed.value = saved.reviewed || {}
      accepted.value = saved.accepted || {}
      downloaded.value = !!saved.downloaded
    } catch {
      // Unreadable: start from the form.
    }
  }

  // "Adapter pour une autre offre": the CV file stays chosen, the offer and the
  // adapted CV are dropped.
  function newOffer() {
    offerText.value = ''
    offerTitle.value = ''
    result.value = null
    adviceBasis.value = ''
    reviewed.value = {}
    accepted.value = {}
    downloaded.value = false
    if (import.meta.client) {
      try {
        sessionStorage.removeItem(STORAGE_KEY)
      } catch {
        // Nothing to clean.
      }
    }
  }

  // Forgets everything (the account was created).
  function clear() {
    file.value = null
    offerText.value = ''
    offerTitle.value = ''
    result.value = null
    adviceBasis.value = ''
    reviewed.value = {}
    accepted.value = {}
    downloaded.value = false
    if (import.meta.client) {
      try {
        sessionStorage.removeItem(STORAGE_KEY)
      } catch {
        // Nothing to clean.
      }
    }
  }

  return {
    file,
    offerText,
    offerTitle,
    result,
    reviewed,
    accepted,
    suggestions,
    suggestionById,
    acceptedCount,
    finalCv,
    toggleSuggestion,
    acceptSuggestion,
    editHeadline,
    editSummary,
    addBullet,
    addSkill,
    toggleAllSuggestions,
    downloaded,
    status,
    generating,
    dailyLimit,
    adviceOutdated,
    loadStatus,
    readOffer,
    generate,
    contentKey,
    cleaned,
    refreshAdvice,
    downloadPdf,
    persist,
    restore,
    newOffer,
    clear,
  }
})
