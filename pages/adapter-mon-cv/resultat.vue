<script setup>
// The free CV adaptation, step 2: the "revision" page. The adapted CV is read
// only; the AI's suggestions are ticked one by one in the cards, and the PDF
// only holds the ticked ones. The CV is in this browser only (see
// stores/freeCv.js); this page is client-rendered (routeRules in nuxt.config).
definePageMeta({ layout: false })

const { t, locale } = useI18n()
useHead({
  title: computed(
    () => `${t('freecv.review.title')} ${t('freecv.review.title_accent')} · Bye Bye Boss`
  ),
  meta: [{ name: 'robots', content: 'noindex' }],
})

const store = useFreeCvStore()
const toast = useToast()
store.restore()
// Nothing to show (opened directly, or the tab was closed): back to the form.
if (!store.result) await navigateTo('/adapter-mon-cv', { replace: true })

const downloading = ref(false)
async function download() {
  downloading.value = true
  try {
    await store.downloadPdf()
  } catch (err) {
    toast.error(err?.message || t('freecv.result.download_error'))
  } finally {
    downloading.value = false
  }
}

function another() {
  store.newOffer()
  navigateTo('/adapter-mon-cv')
}

const languageName = computed(() => {
  const code = store.result?.language
  if (!code) return ''
  try {
    return new Intl.DisplayNames([locale.value], { type: 'language' }).of(code) || code
  } catch {
    return code
  }
})
const offerTitle = computed(() => {
  const fromLink = store.offerTitle?.trim()
  if (fromLink) return fromLink
  const firstLine = (store.offerText || '').split('\n').find((l) => l.trim()) || ''
  return firstLine.length > 80 ? `${firstLine.slice(0, 77).trim()}…` : firstLine.trim()
})

const total = computed(() => store.suggestions.length)
const verdict = computed(() => {
  if (!total.value) return t('freecv.review.verdict_none')
  return store.result?.advice || t('freecv.review.verdict_title')
})
const pdfNote = computed(() =>
  store.acceptedCount
    ? t('freecv.review.pdf_some', store.acceptedCount)
    : t('freecv.review.pdf_none')
)
const allTicked = computed(() => total.value > 0 && store.acceptedCount === total.value)

function whereLabel(s) {
  if (s.section === 'headline') return t('freecv.review.where_headline')
  if (s.section === 'summary') return t('freecv.review.where_summary')
  if (s.section === 'skill') return t('freecv.review.where_skills')
  return t('freecv.review.where_experience', { where: s.where })
}
function cardTitle(s) {
  if (s.section === 'headline') return t('freecv.review.card_headline')
  if (s.section === 'summary') return t('freecv.review.card_summary')
  if (s.section === 'skill') return t('freecv.review.card_skill')
  return s.kind === 'add' ? t('freecv.review.card_add') : t('freecv.review.card_reword')
}
function keep() {
  navigateTo('/adapter-mon-cv/inscription')
}
</script>

<template>
  <div
    v-if="store.result"
    class="relative flex min-h-screen flex-col bg-[#FBF9FF] lg:h-screen lg:overflow-hidden"
  >
    <FreecvNav />

    <main
      class="mx-auto flex w-full max-w-[1180px] flex-col gap-4 px-4 pb-8 pt-2 sm:px-10 lg:min-h-0 lg:flex-1 lg:pb-5"
    >
      <div class="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div class="flex min-w-0 flex-[1_1_420px] flex-col gap-1">
          <h1 class="text-[30px] font-black leading-[1.1] tracking-[-0.5px] text-ink">
            {{ $t('freecv.review.title') }}
            <span class="text-brand">{{ $t('freecv.review.title_accent') }}</span>
          </h1>
          <p v-if="languageName" class="truncate text-sm font-medium text-ink/70">
            {{
              offerTitle
                ? $t('freecv.result.offer_line', { title: offerTitle, language: languageName })
                : $t('freecv.result.offer_line_no_title', { language: languageName })
            }}
          </p>
        </div>
        <div class="flex max-w-full flex-wrap items-center gap-x-3.5 gap-y-2 lg:shrink-0">
          <span
            class="max-w-[240px] text-[12.5px] font-medium text-ink/65 sm:text-right"
            data-testid="pdf-note"
          >
            {{ pdfNote }}
          </span>
          <UiButton variant="primary" size="lg" :loading="downloading" @click="download">
            ⬇ {{ $t('freecv.result.download') }}
          </UiButton>
        </div>
      </div>

      <div class="flex min-h-0 flex-col gap-5 lg:flex-1 lg:flex-row lg:items-stretch">
        <!-- Left: the CV, with what changes -->
        <div
          class="review-pane flex min-w-0 flex-col gap-3.5 lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:pb-3.5 lg:pl-1 lg:pr-3.5 lg:pt-1"
        >
          <div
            class="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-[14px] border-2 border-ink bg-[#F3F1FF] px-3.5 py-2.5"
          >
            <div class="flex items-center gap-2.5 text-[13px] font-medium">
              <span class="h-[18px] w-[18px] shrink-0 rounded border-2 border-ink bg-[#FFE4EA]" />
              {{ $t('freecv.review.removed') }}
            </div>
            <div class="flex items-center gap-2.5 text-[13px] font-medium">
              <span class="h-[18px] w-[18px] shrink-0 rounded border-2 border-ink bg-[#DCFCE7]" />
              {{ $t('freecv.review.added') }}
            </div>
          </div>
          <div
            class="flex items-start gap-2.5 rounded-[14px] border-2 border-ink bg-[#F3F1FF] px-3.5 py-2.5 text-[13px] font-semibold text-ink/80"
          >
            <span aria-hidden="true">✏️</span>
            <span>
              {{ $t('freecv.result.edit_hint') }}
              {{ $t('freecv.review.edit_auto') }}
            </span>
          </div>
          <FreecvRevisionPreview />
        </div>

        <!-- Right: the suggestions to tick -->
        <aside
          class="review-pane flex min-w-0 flex-col gap-[18px] lg:min-h-0 lg:w-[380px] lg:flex-none lg:overflow-y-auto lg:pb-3.5 lg:pl-1 lg:pr-3.5 lg:pt-1 [&>*]:shrink-0"
        >
          <div
            class="flex items-start gap-4 rounded-[22px] border-[3px] border-ink bg-white px-[18px] py-4 shadow-[5px_5px_0_#16122E]"
          >
            <span class="text-[26px] leading-none" aria-hidden="true">🩺</span>
            <div class="flex min-w-0 flex-col gap-2">
              <span
                v-if="total"
                class="w-fit rounded-full border-2 border-ink bg-sun px-3 py-0.5 text-xs font-extrabold"
              >
                {{ $t('freecv.review.chip', total) }}
              </span>
              <p class="text-[14.5px] font-medium leading-[1.6]" data-testid="verdict">
                {{ verdict }}
                <b v-if="total" class="font-extrabold">{{ $t('freecv.review.verdict_rule') }}</b>
              </p>
            </div>
          </div>

          <div v-if="total" class="flex flex-wrap items-center justify-between gap-3">
            <div class="flex items-baseline gap-2.5">
              <h2 class="text-lg font-black">{{ $t('freecv.review.tips_title') }}</h2>
              <span class="text-[13px] font-bold text-ink/60" data-testid="count">
                {{ $t('freecv.review.count', { n: store.acceptedCount, total }) }}
              </span>
            </div>
            <button
              type="button"
              class="min-h-[40px] rounded-full border-2 border-ink bg-white px-4 py-1.5 text-[13px] font-extrabold hover:bg-lav"
              data-testid="toggle-all"
              @click="store.toggleAllSuggestions()"
            >
              {{ allTicked ? $t('freecv.review.clear_all') : $t('freecv.review.accept_all') }}
            </button>
          </div>

          <div
            v-for="(s, i) in store.suggestions"
            :key="s.id"
            class="flex flex-col gap-2.5 rounded-[20px] border-[3px] border-ink bg-white px-[18px] py-4"
            :data-card="s.id"
          >
            <div class="flex items-start gap-3">
              <button
                type="button"
                role="checkbox"
                :aria-checked="!!store.accepted[s.id]"
                :aria-label="
                  store.accepted[s.id]
                    ? $t('freecv.review.remove_label', { n: i + 1 })
                    : $t('freecv.review.accept_label', { n: i + 1 })
                "
                class="flex h-[26px] w-[26px] shrink-0 items-center justify-center rounded-md border-2 border-ink text-[15px] font-black"
                :class="store.accepted[s.id] ? 'bg-brand text-white' : 'bg-white'"
                @click="store.toggleSuggestion(s.id)"
              >
                <span v-if="store.accepted[s.id]">✓</span>
              </button>
              <div class="flex min-w-0 flex-1 flex-col gap-1.5">
                <div class="flex flex-wrap items-center gap-2">
                  <span class="text-xs font-black text-ink/60">{{ i + 1 }}</span>
                  <span
                    class="rounded-full border-2 border-ink px-2.5 py-px text-[11px] font-extrabold"
                    :class="s.kind === 'add' ? 'bg-sun text-ink' : 'bg-lav text-brand-dark'"
                  >
                    {{
                      s.kind === 'add'
                        ? $t('freecv.review.kind_add')
                        : $t('freecv.review.kind_reword')
                    }}
                  </span>
                  <span class="text-xs font-semibold text-ink/60">{{ whereLabel(s) }}</span>
                </div>
                <div class="text-[14.5px] font-extrabold leading-[1.4]">{{ cardTitle(s) }}</div>
              </div>
            </div>
            <div class="flex flex-col gap-1.5 pl-[38px]">
              <div class="break-words text-[13px] leading-[1.55]">
                <span v-if="s.before" class="rounded bg-[#FFE4EA] px-1 text-[#B3173F] line-through">
                  {{ s.before }}
                </span>
                {{ ' ' }}
                <span class="rounded bg-[#DCFCE7] px-1 text-[#0B6B3A] underline">
                  {{ s.after }}
                </span>
              </div>
              <div class="text-[12.5px] font-medium leading-[1.55] text-ink/75">
                {{ s.why || (s.kind === 'add' ? $t('freecv.review.why_add_default') : '') }}
              </div>
            </div>
          </div>

          <div
            v-if="total"
            class="flex flex-col gap-2 rounded-[22px] border-[3px] border-ink bg-lav px-[18px] py-4"
          >
            <h2 class="text-[15px] font-black">{{ $t('freecv.review.legend_title') }}</h2>
            <div class="flex items-start gap-2.5 text-[12.5px] font-medium">
              <span
                class="mt-0.5 h-[14px] w-[14px] shrink-0 rounded border-2 border-ink bg-white"
              />
              {{ $t('freecv.review.legend_reword') }}
            </div>
            <div class="flex items-start gap-2.5 text-[12.5px] font-medium">
              <span class="mt-0.5 h-[14px] w-[14px] shrink-0 rounded border-2 border-ink bg-sun" />
              {{ $t('freecv.review.legend_add') }}
            </div>
          </div>

          <div
            class="flex flex-col gap-3 rounded-[26px] border-[3px] border-ink bg-brand p-[22px] text-white shadow-[8px_8px_0_#16122E]"
          >
            <div class="text-xl font-black leading-[1.3]">{{ $t('freecv.review.keep_title') }}</div>
            <p class="text-[13.5px] font-medium leading-[1.55] text-white/90">
              {{ $t('freecv.review.keep_text') }}
            </p>
            <UiButton variant="sun" data-testid="keep" @click="keep">
              {{ $t('freecv.review.keep_cta') }}
            </UiButton>
          </div>

          <button
            type="button"
            class="w-fit text-[13px] font-bold text-ink/70 underline hover:text-brand"
            @click="another"
          >
            {{ $t('freecv.result.another') }}
          </button>
        </aside>
      </div>
    </main>
  </div>
</template>

<style scoped>
.review-pane {
  scrollbar-width: thin;
  scrollbar-color: #c9c0ff transparent;
}
.review-pane::-webkit-scrollbar {
  width: 8px;
}
.review-pane::-webkit-scrollbar-track {
  background: transparent;
}
.review-pane::-webkit-scrollbar-thumb {
  background: #c9c0ff;
  border-radius: 9999px;
}
.review-pane::-webkit-scrollbar-thumb:hover {
  background: #5b3fe8;
}
</style>
