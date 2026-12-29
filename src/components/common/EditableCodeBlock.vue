<template>
  <div
    class="editable-code-wrapper"
    :class="{ 'error-wrapper': codeError }"
  >
    <CodeBlock
      :code="presentedCode || ''"
      :lang="lang"
    />

    <div
      v-once
      ref="editableInput"
      class="editable-code"
      contenteditable="plaintext-only"
      spellcheck="false"
      @focusout="handleFocusOut"
      @input="handleInput"
    >
      {{ editableCode }}
    </div>
  </div>
</template>

<script setup lang="ts">

import { ref, useTemplateRef, watch } from 'vue'
import CodeBlock from './CodeBlock.vue'
import { CODE_INDENT_SPACES } from '@/constants'

const props = defineProps({
  code: {
    type: String,
    required: true,
  },
  lang: {
    type: String,
    default: '',
  },
})

const emit = defineEmits<{
  (e: 'request-body-changed', newBody: string): void
}>()
// holds codeError
const codeError = ref<boolean>(false)

const formatCode = (codeToFormat: string, codeLang: string): string => {
  let formattedCode = codeToFormat
  codeError.value = false
  if (codeLang === 'json') {
    try {
      formattedCode = JSON.stringify(JSON.parse(codeToFormat), null, CODE_INDENT_SPACES)
    } catch {
      codeError.value = true
    }
  }
  return formattedCode
}

// ref to contentEditable element
const editableInputRef = useTemplateRef('editableInput')

// to hold editable code content
const editableCode = ref<string>(formatCode(props.code, props.lang))

// to hold presented code content
const presentedCode = ref<string>(props.code)


// holds current cursor position
const cursorPosition = ref<number>(0)

/**
 * Setting cursor position on editableInput
 * @param customPosition
 * @param eol  (boolean, when true cursor is set to the end of the line)
 */
const setCursorPosition = (customPosition: number, eol: boolean) => {
  if (typeof window === 'undefined' || !editableInputRef.value || !editableInputRef.value.childNodes[0]) {
    return
  }
  // select text from a window
  const selection = window.getSelection()

  // create a range
  const selectedRange = document.createRange()
  let rangeNode = 0
  let rangePos = customPosition
  for (let i = 0; i < editableInputRef.value.childNodes.length; i++) {
    const contentLen = (editableInputRef.value.childNodes[i]?.textContent || '').length
    if (rangePos - contentLen <= 0) {
      break
    }
    rangeNode++
    rangePos -= contentLen
    if (editableInputRef.value.childNodes[i]?.nodeName === 'BR') {
      rangePos--
    }
  }

  const childNode = editableInputRef.value.childNodes[rangeNode]

  if (!childNode) return

  if (eol) {
    rangePos = childNode.textContent?.length || 0
  }
  selectedRange.setStart(childNode, rangePos)
  // collapse the range at boundaries
  selectedRange.collapse(true)

  // remove all ranges
  selection?.removeAllRanges()

  // add a new range to the selected text
  selection?.addRange(selectedRange)

  // focus the cursor
  editableInputRef.value.focus()
}



/**
 * get cursor position
 */
const getCursorPosition = () => {
  if (typeof window === 'undefined' || !editableInputRef.value) {
    return 0
  }
  const selection = window.getSelection()
  if (!selection) {
    return 0
  }
  const currentArray = editableInputRef.value.innerText.split('')

  const range = selection.rangeCount > 0 ? selection?.getRangeAt(0) : null
  if (range) {
    const clonedRange = range?.cloneRange()
    clonedRange?.selectNodeContents(editableInputRef.value)
    clonedRange?.setEnd(range.endContainer, range?.endOffset)

    // here we have a string but no \n -s , so we would need to count number of \n  in this fragment
    let clonedRangeString = clonedRange.toString()
    const clonnedArray = clonedRangeString.split('')
    let currentPos = clonedRangeString.length

    let currentIdx = 0
    for (let i = 0; i < clonnedArray.length; i++) {
      if (clonnedArray[i] !== '\n' && currentArray[currentIdx] === '\n') {
        currentIdx++
        currentPos++
      }
      currentIdx++
    }
    // this is the trick. when first line is `{` and cursor is on the beginning on second line  we need to
    // increase position
    if (selection.anchorOffset === 0 && currentArray[currentIdx] === '\n') {
      currentPos++
    }
    return currentPos
  }
  return 0
}

/**
 * Handle Enter and backspace clicks
 *
 * @param e event
 */
const handleInput = (e: Event) => {
  let cText = (e.target as HTMLElement).innerText

  // On Enter do auto-indent
  if ((e as InputEvent).inputType === 'insertParagraph') {
    cursorPosition.value = getCursorPosition()

    // get the previous line and see how much it was indented
    if (cursorPosition.value > 1 && presentedCode.value) {
      const linesArray = presentedCode.value.split('\n')

      let prevLine = ''
      let currentIdx = 0
      let lineIdx = 0
      // let's fine prev line where Enter was clicked
      do {
        const currentLine = linesArray[lineIdx]
        if (currentLine === undefined) continue
        currentIdx += (currentLine.length + 1)
        if (currentIdx >= cursorPosition.value) {
          prevLine = currentLine
        }
        lineIdx++
      } while (prevLine === '' && lineIdx <= linesArray.length - 1)

      if (prevLine) {
        let paddings = prevLine.replace(/[^\s].*/, '').length

        // if previous line ends with `{` or `[` - indent more
        if (prevLine.endsWith('{') || prevLine.endsWith('[')) {
          paddings += CODE_INDENT_SPACES
        }

        if (paddings > 0) {
          // inject indentations

          cText = cText.substring(0, cursorPosition.value) + Array(paddings + 1).join(' ') + cText.substring(cursorPosition.value)
          if (editableInputRef.value) {
            editableInputRef.value.innerText = cText
          }
          // force presented code to the resulting one
          presentedCode.value = cText

          // force cursor position to the end of the line
          setCursorPosition(cursorPosition.value, true)
        }
      }
    }
    presentedCode.value = cText
    emit('request-body-changed', cText)
    return
  }


  if ((e as InputEvent).inputType === 'deleteContentBackward') {
    presentedCode.value = cText
    emit('request-body-changed', cText)
    return
  }

  // on any other input clearing error, attempting to format and emitting change event
  // so that our request sample reactively changes as we type
  codeError.value = false
  let resText = formatCode(cText, props.lang)
  presentedCode.value = resText
  cursorPosition.value = getCursorPosition()
  emit('request-body-changed', resText)
}

/**
 * handle focus out
 *
 * @param e
 */
const handleFocusOut = (e: Event) => {
  codeError.value = false
  const cText = (e.target as HTMLElement).innerText
  let resText = formatCode(cText, props.lang)
  editableCode.value = resText
  if (editableInputRef.value) {
    editableInputRef.value.innerText = editableCode.value
  }
  presentedCode.value = resText
  emit('request-body-changed', resText)
}


watch(() => ({ code: props.code, lang: props.lang, editableInput: editableInputRef.value }),
  ({ code: newCode, lang: newLang, editableInput: newEditableInput }) => {
    if (newCode !== newEditableInput?.innerText) {
      editableCode.value = formatCode(newCode, newLang)
      presentedCode.value = editableCode.value
      if (newEditableInput) {
        newEditableInput.innerText = editableCode.value
        if (cursorPosition.value !== 0) {
          setCursorPosition(cursorPosition.value, true)
        }
      }
    }
  })
</script>

<style lang="scss">
// Shiki code blocks; dark theme
html.dark,
[data-portal-color-mode="dark"] {
  // Force the scrollable container to match the shiki background color
  .editable-code-wrapper {
    /* stylelint-disable-next-line @kong/stylelint-plugin-design-tokens/token-var-usage */
    background-color: var(--kui-code-block-color-background, var(--kui-spec-renderer-color-background-neutral, var(--kui-color-background-neutral-weakest, $kui-color-background-neutral-strongest))) !important;

    .editable-code {
      /* stylelint-disable-next-line @kong/stylelint-plugin-design-tokens/token-var-usage */
      caret-color: var(--kui-color-text, $kui-color-text-inverse);
    }
  }
}
</style>

<style lang="scss" scoped>
.editable-code-wrapper {
  // matches the background of the highlighted CodeBlock underneath
  background-color: var(--kui-code-block-color-background, var(--kui-spec-renderer-color-background-neutral, var(--kui-color-background-neutral-weakest, $kui-color-background-neutral-weakest)));
  box-sizing: border-box;
  font-family: var(--kui-spec-renderer-font-family-code, var(--kui-font-family-code, $kui-font-family-code));
  font-size: var(--kui-font-size-20, $kui-font-size-20);
  font-weight: var(--kui-font-weight-regular, $kui-font-weight-regular);
  line-height: var(--kui-line-height-30, $kui-line-height-30);
  max-height: 300px;
  overflow-y: auto;
  position: relative;

  // unset max-height and overflow-y in CodeBlock so that it's controlled by .editable-code-wrapper instead
  :deep(.code-block pre) {
    max-height: unset;
    overflow-y: visible;
  }

  .editable-code {
    background: transparent;
    caret-color: var(--kui-color-text, $kui-color-text);
    color: transparent;
    font-family: var(--kui-spec-renderer-font-family-code, var(--kui-font-family-code, $kui-font-family-code));
    font-size: var(--kui-font-size-20, $kui-font-size-20);
    font-weight: var(--kui-font-weight-regular, $kui-font-weight-regular);
    left: calc(4ch + 14px);
    line-height: var(--kui-line-height-30, $kui-line-height-30);
    min-width: fit-content;
    outline: none;
    overflow-wrap: break-word;
    position: absolute;
    top: 8px;
    white-space: break-spaces;
    width: calc(100% - calc(4ch + 14px) - 8px); // 100% - left offset - 8px padding
  }

  &.error-wrapper {
    border: var(--kui-border-width-10, $kui-border-width-10) solid var(--kui-color-border-danger, $kui-color-border-danger);
  }
}
</style>
