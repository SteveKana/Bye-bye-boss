<script setup>
// The CV as the visitor will get it, read only. Every suggestion that is not
// ticked yet shows both texts (the candidate's own struck in red, the proposal
// underlined in green); once ticked it reads as plain CV text. The CV never
// changes here: ticking is done in the cards next to it (see
// stores/freeCv.js: `suggestions`, `finalCv`).
const store = useFreeCvStore()
const cv = computed(() => store.result)

const on = (id) => !!store.accepted[id]
const suggestion = (id) => store.suggestions.find((s) => s.id === id)

const LABEL = 'text-[12px] font-black uppercase tracking-[0.1em] text-brand'
const DEL = 'rounded bg-[#FFE4EA] px-1 text-[#B3173F] line-through'
const INS = 'rounded bg-[#DCFCE7] px-1 text-[#0B6B3A] underline'
</script>

<template>
  <div
    v-if="cv"
    class="flex min-w-0 flex-col gap-[22px] rounded-[26px] border-[3px] border-ink bg-white p-5 shadow-[8px_8px_0_#16122E] sm:px-12 sm:py-10"
  >
    <!-- Identity -->
    <div class="flex flex-col gap-1.5 border-b-[3px] border-ink pb-4">
      <div class="break-words text-[30px] font-black tracking-[-0.4px] text-ink">
        {{ cv.first_name }} {{ cv.last_name }}
      </div>
      <div class="break-words text-[17px] font-extrabold text-brand" data-testid="preview-headline">
        <template v-if="suggestion('headline') && !on('headline')">
          <span v-if="cv.original_headline" :class="DEL">{{ cv.original_headline }}</span>
          {{ ' ' }}
          <span :class="INS">{{ cv.headline }}</span>
        </template>
        <template v-else>
          {{ on('headline') ? cv.headline : cv.original_headline || cv.headline }}
        </template>
      </div>
      <div class="break-words text-[13px] font-medium text-ink/70">
        {{ [cv.email, cv.location, cv.phone].filter(Boolean).join(' · ') }}
      </div>
    </div>

    <!-- Profile -->
    <section v-if="cv.summary || cv.original_summary" class="flex flex-col gap-2">
      <h3 :class="LABEL">{{ $t('freecv.result.section_profile') }}</h3>
      <p class="break-words text-[14px] leading-[1.7]" data-testid="preview-summary">
        <template v-if="suggestion('summary') && !on('summary')">
          <span v-if="cv.original_summary" :class="DEL">{{ cv.original_summary }}</span>
          {{ ' ' }}
          <span :class="INS">{{ cv.summary }}</span>
        </template>
        <template v-else>
          {{ on('summary') ? cv.summary : cv.original_summary || cv.summary }}
        </template>
      </p>
    </section>

    <!-- Experiences -->
    <section class="flex flex-col gap-3.5">
      <h3 :class="LABEL">{{ $t('freecv.result.section_experiences') }}</h3>

      <div v-for="(exp, e) in cv.experiences" :key="e" class="flex flex-col gap-1.5">
        <div class="flex flex-col">
          <span class="text-base font-extrabold">{{ exp.title }}</span>
          <span class="text-[13px] font-medium text-ink/60">
            {{ [exp.company, exp.period].filter(Boolean).join(' · ') }}
          </span>
        </div>
        <ul class="flex flex-col gap-1.5 pl-1 text-[14px] leading-[1.65]">
          <template v-for="(bullet, b) in exp.bullets" :key="b">
            <!-- A proposed line that is not ticked yet -->
            <li
              v-if="bullet.text.trim() && suggestion(`b:${e}:${b}`)"
              class="flex gap-2.5"
              :data-suggestion="`b:${e}:${b}`"
            >
              <span v-if="!bullet.context" class="font-black text-brand" aria-hidden="true">•</span>
              <span class="min-w-0 break-words">
                <template v-if="on(`b:${e}:${b}`)">{{ bullet.text }}</template>
                <template v-else>
                  <template v-if="bullet.status === 'modified'">
                    <span :class="DEL">{{ bullet.original_text }}</span>
                    {{ ' ' }}
                  </template>
                  <span :class="INS">{{ bullet.text }}</span>
                </template>
              </span>
            </li>
            <!-- A line of the candidate's own -->
            <li v-else-if="bullet.text.trim()" class="flex gap-2.5">
              <span v-if="!bullet.context" class="font-black text-brand" aria-hidden="true">•</span>
              <span class="min-w-0 break-words">{{ bullet.text }}</span>
            </li>
          </template>
        </ul>
      </div>
    </section>

    <!-- Skills -->
    <section v-if="cv.skills.length" class="flex flex-col gap-2">
      <h3 :class="LABEL">{{ $t('freecv.result.section_skills') }}</h3>
      <div class="flex flex-wrap gap-2">
        <template v-for="(s, i) in cv.skills" :key="i">
          <span
            v-if="!s.added || on(`s:${i}`)"
            class="rounded-full border-2 border-ink px-3 py-1 text-[13px] font-semibold"
          >
            {{ s.skill }}
          </span>
          <span
            v-else
            class="rounded-full border-2 border-ink bg-[#DCFCE7] px-3 py-1 text-[13px] font-semibold text-[#0B6B3A] underline"
            :data-suggestion="`s:${i}`"
          >
            {{ s.skill }}
          </span>
        </template>
      </div>
    </section>

    <!-- Education, languages, certifications: never rewritten -->
    <section v-if="cv.formations.length" class="flex flex-col gap-1.5">
      <h3 :class="LABEL">{{ $t('freecv.result.section_formations') }}</h3>
      <div v-for="(f, i) in cv.formations" :key="i" class="text-[14px]">
        <span class="font-bold">{{ f.title }}</span>
        <template v-if="f.school_period">
          <span class="text-ink/50"> — </span>
          <span class="text-[13px] text-ink/70">{{ f.school_period }}</span>
        </template>
      </div>
    </section>

    <section v-if="cv.languages.length" class="flex flex-col gap-1.5">
      <h3 :class="LABEL">{{ $t('freecv.result.section_languages') }}</h3>
      <div v-for="(l, i) in cv.languages" :key="i" class="text-[14px]">
        <span class="font-bold">{{ l.name }}</span>
        <template v-if="l.level">
          <span class="text-ink/50"> : </span>
          <span class="text-[13px] text-ink/70">{{ l.level }}</span>
        </template>
      </div>
    </section>

    <section v-if="cv.certifications.length" class="flex flex-col gap-1.5">
      <h3 :class="LABEL">{{ $t('freecv.result.section_certifications') }}</h3>
      <div v-for="(c, i) in cv.certifications" :key="i" class="text-[14px]">
        <span class="font-bold">{{ c.title }}</span>
        <template v-if="c.issuer_period">
          <span class="text-ink/50"> — </span>
          <span class="text-[13px] text-ink/70">{{ c.issuer_period }}</span>
        </template>
      </div>
    </section>
  </div>
</template>
