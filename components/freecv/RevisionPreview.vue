<script setup>
// The CV as the visitor will get it, editable where it stands. Every suggestion
// that is not ticked yet shows both texts (the candidate's own struck in red,
// the proposal underlined in green); once ticked it reads as plain CV text.
// Ticking is done in the cards next to it. Retyping a proposed text takes it:
// its card gets ticked. Everything else (names, titles, lines, skills,
// education...) is retyped, added or deleted freely, as the visitor wishes.
// See stores/freeCv.js: `suggestions`, `finalCv`.
const store = useFreeCvStore()
const cv = computed(() => store.result)

const sug = (id) => store.suggestionById[id]
const on = (id) => !!store.accepted[id]
// A proposal the visitor has not taken (yet): shown with the marks.
const pending = (id) => !!sug(id) && !on(id)

function editBullet(bullet) {
  const id = `b:${bullet.uid}`
  if (sug(id)) store.acceptSuggestion(id)
  // The visitor's own retyping of a line is not an AI proposal.
  else if (bullet.status === 'modified') bullet.status = 'unchanged'
}
function editSkill(skill) {
  const id = `s:${skill.uid}`
  if (sug(id)) store.acceptSuggestion(id)
}

const newSkill = ref('')
function addSkill() {
  store.addSkill(newSkill.value)
  newSkill.value = ''
}

const LABEL = 'text-[12px] font-black uppercase tracking-[0.1em] text-brand'
const DEL = 'rounded bg-[#FFE4EA] px-1 text-[#B3173F] line-through'
const INS = 'bg-[#DCFCE7] px-1 text-[#0B6B3A] underline'
const ROW_BUTTON =
  'shrink-0 rounded-full border-2 border-ink/20 px-2.5 py-0.5 text-xs font-semibold text-ink/60 hover:border-danger hover:text-danger'
const ADD_BUTTON =
  'w-fit rounded-full border-2 border-dashed border-ink/30 px-3 py-1 text-xs font-bold text-ink/60 hover:border-brand hover:text-brand'

// What the visitor types is kept in this tab as they go.
watch(cv, () => store.persist(), { deep: true })
</script>

<template>
  <div
    v-if="cv"
    class="flex min-w-0 flex-col gap-[22px] rounded-[26px] border-[3px] border-ink bg-white p-5 shadow-[8px_8px_0_#16122E] sm:px-12 sm:py-10"
  >
    <!-- Identity -->
    <div class="flex flex-col gap-1.5 border-b-[3px] border-ink pb-4">
      <div class="break-words text-[30px] font-black tracking-[-0.4px] text-ink">
        <FreecvInlineEdit v-model="cv.first_name" :placeholder="$t('common.first_name')" />
        {{ ' ' }}
        <FreecvInlineEdit v-model="cv.last_name" :placeholder="$t('common.last_name')" />
      </div>
      <div class="break-words text-[17px] font-extrabold text-brand" data-testid="preview-headline">
        <template v-if="pending('headline') && cv.original_headline">
          <span :class="DEL">{{ cv.original_headline }}</span>
          {{ ' ' }}
        </template>
        <FreecvInlineEdit
          :model-value="cv.headline"
          :class="pending('headline') ? INS : ''"
          :placeholder="$t('freecv.result.section_headline')"
          @update:model-value="store.editHeadline"
        />
      </div>
      <div class="break-words text-[13px] font-medium text-ink/70">
        <FreecvInlineEdit v-model="cv.email" :placeholder="$t('common.email')" />
        <span aria-hidden="true"> · </span>
        <FreecvInlineEdit
          v-model="cv.location"
          :placeholder="$t('onboarding.verification.location')"
        />
        <span aria-hidden="true"> · </span>
        <FreecvInlineEdit v-model="cv.phone" placeholder="Tel." />
      </div>
    </div>

    <!-- Profile -->
    <section class="flex flex-col gap-2">
      <h3 :class="LABEL">{{ $t('freecv.result.section_profile') }}</h3>
      <p class="break-words text-[14px] leading-[1.7]" data-testid="preview-summary">
        <template v-if="pending('summary') && cv.original_summary">
          <span :class="DEL">{{ cv.original_summary }}</span>
          {{ ' ' }}
        </template>
        <FreecvInlineEdit
          :model-value="cv.summary"
          :class="pending('summary') ? INS : ''"
          :placeholder="$t('freecv.result.section_profile')"
          @update:model-value="store.editSummary"
        />
      </p>
    </section>

    <!-- Experiences -->
    <section class="flex flex-col gap-3.5">
      <h3 :class="LABEL">{{ $t('freecv.result.section_experiences') }}</h3>

      <div v-for="(exp, e) in cv.experiences" :key="e" class="flex flex-col gap-1.5">
        <div class="flex flex-col">
          <span class="text-base font-extrabold">
            <FreecvInlineEdit v-model="exp.title" :aria-label="exp.title" />
          </span>
          <span class="text-[13px] font-medium text-ink/60">
            <FreecvInlineEdit
              v-model="exp.company"
              :placeholder="$t('freecv.result.placeholder_company')"
            />
            <span aria-hidden="true"> · </span>
            <FreecvInlineEdit
              v-model="exp.period"
              :placeholder="$t('freecv.result.placeholder_period')"
            />
          </span>
        </div>
        <ul class="flex flex-col gap-1.5 pl-1 text-[14px] leading-[1.65]">
          <li
            v-for="(bullet, b) in exp.bullets"
            :key="bullet.uid"
            class="group flex items-start gap-2.5"
            :data-line="`b:${bullet.uid}`"
          >
            <span v-if="!bullet.context" class="font-black text-brand" aria-hidden="true">•</span>
            <span class="min-w-0 flex-1 break-words">
              <template v-if="pending(`b:${bullet.uid}`) && bullet.status === 'modified'">
                <span :class="DEL">{{ bullet.original_text }}</span>
                {{ ' ' }}
              </template>
              <FreecvInlineEdit
                v-model="bullet.text"
                :class="pending(`b:${bullet.uid}`) ? INS : ''"
                :placeholder="$t('freecv.result.placeholder_line')"
                :aria-label="`${exp.title} · ${b + 1}`"
                @edit="editBullet(bullet)"
              />
            </span>
            <button
              v-if="!sug(`b:${bullet.uid}`)"
              type="button"
              :class="ROW_BUTTON"
              class="lg:opacity-0 lg:focus:opacity-100 lg:group-hover:opacity-100"
              :aria-label="$t('freecv.result.remove_line')"
              :title="$t('freecv.result.remove_line')"
              @click="exp.bullets.splice(b, 1)"
            >
              ×
            </button>
          </li>
        </ul>
        <button type="button" :class="ADD_BUTTON" @click="store.addBullet(exp)">
          + {{ $t('freecv.result.add_line') }}
        </button>
      </div>
    </section>

    <!-- Skills -->
    <section class="flex flex-col gap-2">
      <h3 :class="LABEL">{{ $t('freecv.result.section_skills') }}</h3>
      <div class="flex flex-wrap gap-2">
        <span
          v-for="(s, i) in cv.skills"
          :key="s.uid"
          class="inline-flex items-center gap-1 rounded-full border-2 border-ink py-0.5 pl-3 pr-1.5 text-[13px] font-semibold"
          :class="pending(`s:${s.uid}`) ? 'bg-[#DCFCE7] text-[#0B6B3A] underline' : 'bg-white'"
          :data-line="`s:${s.uid}`"
        >
          <FreecvInlineEdit
            v-model="s.skill"
            :aria-label="s.skill"
            :placeholder="$t('freecv.result.add_skill')"
            @edit="editSkill(s)"
          />
          <button
            v-if="!sug(`s:${s.uid}`)"
            type="button"
            class="font-black text-ink/50 hover:text-danger"
            :aria-label="$t('freecv.result.remove_skill', { name: s.skill })"
            @click="cv.skills.splice(i, 1)"
          >
            ×
          </button>
        </span>
      </div>
      <div class="flex gap-2">
        <input
          v-model="newSkill"
          type="text"
          :placeholder="$t('freecv.result.add_skill')"
          :aria-label="$t('freecv.result.add_skill')"
          class="w-full max-w-xs rounded-xl border-2 border-ink/20 bg-white px-3 py-1.5 text-[13px] text-ink outline-none focus:border-brand"
          @keydown.enter.prevent="addSkill"
        />
        <UiButton variant="secondary" size="sm" :disabled="!newSkill.trim()" @click="addSkill">
          {{ $t('freecv.result.add_row') }}
        </UiButton>
      </div>
    </section>

    <!-- Education -->
    <section class="flex flex-col gap-2">
      <h3 :class="LABEL">{{ $t('freecv.result.section_formations') }}</h3>
      <div v-for="(f, i) in cv.formations" :key="i" class="flex items-start gap-2">
        <div class="min-w-0 flex-1 break-words text-[14px]">
          <span class="font-bold">
            <FreecvInlineEdit
              v-model="f.title"
              :placeholder="$t('freecv.result.placeholder_formation')"
            />
          </span>
          <span aria-hidden="true" class="text-ink/50"> — </span>
          <span class="text-[13px] text-ink/70">
            <FreecvInlineEdit
              v-model="f.school_period"
              :placeholder="$t('freecv.result.placeholder_formation_meta')"
            />
          </span>
        </div>
        <button
          type="button"
          :class="ROW_BUTTON"
          :aria-label="$t('freecv.result.remove_row')"
          @click="cv.formations.splice(i, 1)"
        >
          ×
        </button>
      </div>
      <button
        type="button"
        :class="ADD_BUTTON"
        @click="cv.formations.push({ title: '', school_period: '' })"
      >
        + {{ $t('freecv.result.add_row') }}
      </button>
    </section>

    <!-- Languages -->
    <section class="flex flex-col gap-2">
      <h3 :class="LABEL">{{ $t('freecv.result.section_languages') }}</h3>
      <div v-for="(l, i) in cv.languages" :key="i" class="flex items-start gap-2">
        <div class="min-w-0 flex-1 break-words text-[14px]">
          <span class="font-bold">
            <FreecvInlineEdit
              v-model="l.name"
              :placeholder="$t('freecv.result.placeholder_language')"
            />
          </span>
          <span aria-hidden="true" class="text-ink/50"> : </span>
          <span class="text-[13px] text-ink/70">
            <FreecvInlineEdit
              v-model="l.level"
              :placeholder="$t('freecv.result.placeholder_level')"
            />
          </span>
        </div>
        <button
          type="button"
          :class="ROW_BUTTON"
          :aria-label="$t('freecv.result.remove_row')"
          @click="cv.languages.splice(i, 1)"
        >
          ×
        </button>
      </div>
      <button type="button" :class="ADD_BUTTON" @click="cv.languages.push({ name: '', level: '' })">
        + {{ $t('freecv.result.add_row') }}
      </button>
    </section>

    <!-- Certifications -->
    <section class="flex flex-col gap-2">
      <h3 :class="LABEL">{{ $t('freecv.result.section_certifications') }}</h3>
      <div v-for="(c, i) in cv.certifications" :key="i" class="flex items-start gap-2">
        <div class="min-w-0 flex-1 break-words text-[14px]">
          <span class="font-bold">
            <FreecvInlineEdit
              v-model="c.title"
              :placeholder="$t('freecv.result.placeholder_cert')"
            />
          </span>
          <span aria-hidden="true" class="text-ink/50"> — </span>
          <span class="text-[13px] text-ink/70">
            <FreecvInlineEdit
              v-model="c.issuer_period"
              :placeholder="$t('freecv.result.placeholder_cert_meta')"
            />
          </span>
        </div>
        <button
          type="button"
          :class="ROW_BUTTON"
          :aria-label="$t('freecv.result.remove_row')"
          @click="cv.certifications.splice(i, 1)"
        >
          ×
        </button>
      </div>
      <button
        type="button"
        :class="ADD_BUTTON"
        @click="cv.certifications.push({ title: '', issuer_period: '' })"
      >
        + {{ $t('freecv.result.add_row') }}
      </button>
    </section>
  </div>
</template>
