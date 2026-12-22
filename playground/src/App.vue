<script setup lang="ts">
import type { AudioPart, ImagePart, Message, UserMessageContent } from '@xsai/text'

import { useDark, useToggle } from '@vueuse/core'
import { collect, generateText, streamText } from '@xsai/text'
import { computed, onMounted, ref, toRaw } from 'vue'
import { checkPromptAvailability, checkPromptExistSync, createChatProvider, downloadModel } from 'xsai-chromium-prompt'

import InputFile from './components/InputFile.vue'
import Progress from './components/Progress.vue'

const isDark = useDark()
const toggleDark = useToggle(isDark)

// Check Availability
const availability = ref('unavailable')
const existence = ref(false)
const downloadModelProgress = ref(0)

onMounted(async () => {
  const availabilityNow = await checkPromptAvailability()
  const existenceNow = checkPromptExistSync()
  availability.value = availabilityNow
  existence.value = existenceNow
  if (availabilityNow === 'available')
    downloadModelProgress.value = 1
})

async function download() {
  const resultAvailability = await downloadModel(p => downloadModelProgress.value = p)
  availability.value = resultAvailability
}

// conversation
const systemPromptInput = ref('')
const userInput = ref('')
const isExecuting = ref(false)
const filesInput = ref<File[]>([])

// input files

function deleteFile(file: File) {
  filesInput.value = filesInput.value.filter(i => i !== file)
}

function handleFilesChange(files: File[]) {
  filesInput.value = [...filesInput.value, ...files]
}

// not include System Prompt
const contextMessages = ref<Message[]>([])
const isStream = ref(true)
const streamOutput = ref('')

function clean() {
  contextMessages.value = []
  userInput.value = ''
  systemPromptInput.value = ''
}

const chatProvider = createChatProvider({ expectedInputs: [{ type: 'audio' }, { type: 'image' }] })

async function execute() {
  function fileToBase64(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => {
        const dataUrl = reader.result as string
        resolve(dataUrl)
      }
      reader.onerror = error => reject(error)
      reader.readAsDataURL(file)
    })
  }
  function isWav(type: string) {
    const AUDIO_WAV = new Set<string>(['audio/vnd.wave', 'audio/wav', 'audio/x-wav'])
    return AUDIO_WAV.has(type)
  }
  async function convertFilesToContentParts(files: File[]): Promise<(AudioPart | ImagePart)[]> {
    const parts: (AudioPart | ImagePart)[] = []
    for (const f of files) {
      if (f.type === 'audio/mpeg' || isWav(f.type)) {
        parts.push({
          data: await fileToBase64(f),
          type: 'audio',
        })
      }
      else if (f.type.startsWith('image/')) {
        parts.push({
          data: await fileToBase64(f),
          type: 'image',
        })
      }
      else {
        throw new Error('UnsupportedFile')
      }
    }
    return parts
  }

  isExecuting.value = true
  streamOutput.value = ''

  const tempUserInput = userInput.value
  userInput.value = ''
  const tempFileInput = filesInput.value
  filesInput.value = []

  let pureMessages: Message[] = structuredClone(toRaw(contextMessages.value))
  if (pureMessages.length === 0 && systemPromptInput.value) {
    pureMessages = [
      { content: systemPromptInput.value, role: 'system' },
      ...pureMessages,
    ]
  }
  let contentInput: string | UserMessageContent[]
  try {
    if (tempFileInput.length > 0) {
      const parts: UserMessageContent[] = await convertFilesToContentParts(tempFileInput)
      parts.push({ text: tempUserInput, type: 'text' })
      contentInput = parts
    }
    else {
      contentInput = tempUserInput
    }
  }
  catch {
    userInput.value = tempUserInput
    filesInput.value = tempFileInput
    isExecuting.value = false
    alert('Unsupported File! Only mp3/wav Audio and Image Are Acceptable')
    return
  }

  const userMessage: Message = { content: contentInput, role: 'user' }
  pureMessages = [...pureMessages, userMessage]
  contextMessages.value = pureMessages

  try {
    if (isStream.value) {
      const [renderStream, collectStream] = streamText(chatProvider.model, {
        input: pureMessages,
      }).tee()
      const resultPromise = collect(collectStream)
      for await (const event of renderStream) {
        if (event.type === 'text.delta')
          streamOutput.value += event.delta
      }
      const result = await resultPromise
      contextMessages.value = [...pureMessages, result.message]
    }
    else {
      const result = await generateText(chatProvider.model, {
        input: pureMessages,
      })
      contextMessages.value = [...pureMessages, result.message]
    }
  }
  catch {
    userInput.value = tempUserInput
    filesInput.value = tempFileInput
  }
  finally {
    isExecuting.value = false
  }
}

// render
const contextMessagesWithoutSystemPrompt = computed(() =>
  contextMessages.value.filter(i => i.role !== 'system'),
)

function formatContent(content: Message['content']): string {
  if (typeof content === 'string')
    return content
  return content.map(part => part.type === 'text' ? part.text : `[${part.type}]`).join('')
}
</script>

<template>
  <div mx-auto max-w-screen-lg flex flex-col gap-2 p-4>
    <header flex flex-row items-center justify-between>
      <h1 text-2xl>
        <a href="https://github.com/moeru-ai/xsai">xsAI</a> + <a
          href="https://developer.chrome.com/docs/ai/prompt-api"
        >🦖 Chromium Prompt API</a> Provider Playground
      </h1>
      <div flex flex-row items-center gap-2>
        <button text-lg @click="() => toggleDark()">
          <div v-if="isDark" i-solar:moon-stars-bold-duotone />
          <div v-else i-solar:sun-bold />
        </button>
        <a href="https://github.com/moeru-ai/xsai-chromium-prompt">
          <div i-simple-icons:github />
        </a>
      </div>
    </header>
    <div flex flex-col gap-2>
      <h2 text-xl>
        Status ({{ existence ? "Prompt API exists" : "Prompt API does not exist" }})
      </h2>
      <div w-full flex flex-row gap-2>
        <div w-full>
          <Progress :percentage="downloadModelProgress * 100" :text="availability" />
        </div>
        <button rounded-lg bg="blue-100 dark:blue-900" px-4 py-2 @click="download">
          Download
        </button>
      </div>
    </div>
    <div flex flex-col gap-2>
      <h2 text-xl>
        System Prompt
      </h2>
      <div>
        <textarea
          v-model="systemPromptInput" h-full w-full rounded-lg bg="neutral-100 dark:neutral-800" p-4 font-mono
          :disabled="contextMessages.length > 0"
        />
      </div>
    </div>
    <div flex flex-col gap-2>
      <h2 text-xl>
        Conversion
      </h2>
      <div>
        <textarea v-model="userInput" h-full w-full rounded-lg bg="neutral-100 dark:neutral-800" p-4 font-mono />
      </div>
      <ol flex flex-row gap-2 flex-wrap>
        <li
          v-for="f in filesInput"
          :key="`${f.name}-${f.lastModified.toString()}`"
          border-2 rounded-xl py-2 px-4 flex flex-row border-neutral-200 dark:border-neutral-700 gap-1
          items-center
        >
          <button i-at-icons:cross @click="deleteFile(f)" />
          <span>{{ f.name }}</span>
        </li>
      </ol>
      <div flex flex-row gap-2>
        <button
          rounded-lg bg="blue-100 dark:blue-900" px-4 py-2 flex items-center gap-2 :disabled="isExecuting || userInput === '' || availability !== 'available'"
          @click="execute"
        >
          <template v-if="isExecuting">
            <div i-svg-spinners:180-ring />
            <span>Generating...</span>
          </template>
          <template v-else>
            Chat
          </template>
        </button>
        <button
          rounded-lg bg="blue-100 dark:blue-900" px-4 py-2 flex items-center gap-2 :disabled="isExecuting"
          @click="clean"
        >
          Clean
        </button>
        <InputFile px-4 py-2 @update:model-value="handleFilesChange" />
        <div px-4 py-2 flex items-center gap-2>
          <input v-model="isStream" type="checkbox">
          Stream
        </div>
      </div>
    </div>
    <div flex flex-col gap-6>
      <ol
        v-for="msg in contextMessagesWithoutSystemPrompt"
        :key="`${msg.role}-${formatContent(msg.content)}`"
        flex flex-col gap-6
      >
        <li flex flex-col gap-2>
          <h4 text-lg>
            <b>{{ msg.role }}</b>
          </h4>
          <div>{{ formatContent(msg.content) }}</div>
        </li>
      </ol>
      <div v-if="isExecuting && isStream" flex flex-col gap-2>
        <h4 text-lg>
          <b>{{ "assistant" }}</b>
        </h4>
        <div>{{ streamOutput }}</div>
      </div>
    </div>
  </div>
</template>

<style>
html,
body,
#app {
  height: 100%;
  margin: 0;
  padding: 0;
  overscroll-behavior: none;
}

html {
  background: #fff;
  transition: all 0.3s ease-in-out;
}

html.dark {
  background: #121212;
  color-scheme: dark;
}
</style>
