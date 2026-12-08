<script setup>
// A piece of text that can be retyped where it stands, inside a sentence (a
// textarea cannot sit inside running text). Plain text only, one line: Enter
// leaves the field. The text is written into the element by hand, not bound,
// so the cursor never jumps while the visitor types.
const props = defineProps({
  modelValue: { type: String, default: '' },
  placeholder: { type: String, default: '' },
  ariaLabel: { type: String, default: '' },
})
const emit = defineEmits(['update:modelValue', 'edit'])

const el = ref(null)

function write(value) {
  if (el.value && el.value.textContent !== value) el.value.textContent = value
}
onMounted(() => write(props.modelValue))
watch(
  () => props.modelValue,
  (value) => {
    if (document.activeElement !== el.value) write(value)
  }
)

function onInput() {
  const value = el.value.textContent
  emit('edit')
  emit('update:modelValue', value)
}
function onPaste(event) {
  event.preventDefault()
  const text = (event.clipboardData?.getData('text/plain') || '').replace(/\s*\n\s*/g, ' ')
  document.execCommand('insertText', false, text)
}
function onKeydown(event) {
  if (event.key === 'Enter') {
    event.preventDefault()
    el.value.blur()
  }
}
function onBlur() {
  // Show what is really stored (the store may have cleaned it).
  write(props.modelValue)
}
</script>

<template>
  <span
    ref="el"
    contenteditable="true"
    role="textbox"
    spellcheck="false"
    :aria-label="ariaLabel || placeholder"
    :data-placeholder="placeholder"
    class="inline-edit cursor-text rounded outline-none hover:bg-lav/60 focus:bg-lav/80 focus:ring-2 focus:ring-brand/40"
    @input="onInput"
    @paste="onPaste"
    @keydown="onKeydown"
    @blur="onBlur"
  />
</template>

<style scoped>
.inline-edit:empty::before {
  content: attr(data-placeholder);
  color: rgb(22 18 46 / 0.35);
}
</style>
