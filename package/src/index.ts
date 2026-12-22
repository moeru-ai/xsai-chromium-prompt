/// <reference types="dom-chromium-ai" />

import type { AudioPart, Content, ImagePart, Message, TextEvent, LanguageModel as XSALanguageModel } from '@xsai/text'

import { XSAIError } from '@xsai/text'

// Copy from dom-chromium-ai

export type Availability = 'available' | 'downloadable' | 'downloading' | 'unavailable'

export type LanguageModelCreateCoreOptions = LanguageModelSamplingOptions & {
  expectedInputs?: LanguageModelExpected[]
  expectedOutputs?: LanguageModelExpected[]
  tools?: LanguageModelTool[]
}

export interface LanguageModelExpected {
  languages?: string[]
  type: LanguageModelMessageType
}

export type LanguageModelSamplingMode
  = | 'balanced'
    | 'creative'
    | 'most-creative'
    | 'most-predictable'
    | 'predictable'

/**
 * samplingMode and the raw sampling params (topK, temperature) are mutually exclusive.
 * Providing both results in a TypeError at runtime.
 * Note: topK and temperature are only available in Chrome extension contexts (Chrome 151+).
 */
export type LanguageModelSamplingOptions
  = | { samplingMode?: LanguageModelSamplingMode, temperature?: never, topK?: never }
    | {
      samplingMode?: never
      /** @deprecated Restricted to web extension contexts only. */
      temperature?: number
      /** @deprecated Restricted to web extension contexts only. */
      topK?: number
    }

export interface LanguageModelTool {
  description: string
  execute: LanguageModelToolFunction
  inputSchema: object
  name: string
}

export interface LanguageModelToolFunction {
  (...args: any[]): Promise<string>
}

interface ChatProvider {
  model: XSALanguageModel
  protocol: 'chat-completions'
}

type LanguageModelMessageType = 'audio' | 'image' | 'text'

export async function checkPromptAvailability(options?: LanguageModelCreateCoreOptions): Promise<Availability> {
  try {
    return await LanguageModel.availability(options)
  }
  catch {
    return 'unavailable'
  }
}

export function checkPromptExistSync(): boolean {
  if ((typeof LanguageModel === 'function') && (typeof LanguageModel.create === 'function') && (typeof LanguageModel.availability === 'function')) {
    try {
      LanguageModel.availability()
      return true
    }
    catch {
      return false
    }
  }
  else {
    return false
  }
}

// max of the progress is 1
export async function downloadModel(onProgress?: (progress: number) => void, options?: LanguageModelCreateCoreOptions): Promise<Availability> {
  const availability = await checkPromptAvailability(options)
  switch (availability) {
    case 'available':
      if (onProgress)
        onProgress(1)
      return 'available'
    case 'downloadable':
    case 'downloading':{
      const entireOption: LanguageModelCreateOptions = { ...options }
      if (onProgress) {
        entireOption.monitor = m =>
          m.addEventListener('downloadprogress', e => onProgress(e.loaded))
      }
      await LanguageModel.create(entireOption)
      if (onProgress)
        onProgress(1)
      return await checkPromptAvailability(options)
    }
    case 'unavailable':
    default:
      return availability
  }
}

// Because of the format of messages is different between chromium

function base64ToUint8Array(src: string): Uint8Array<ArrayBuffer> {
  const binary = atob(src)
  return Uint8Array.from(binary, ch => ch.charCodeAt(0))
}

// The Prompt API accepts a BufferSource (ArrayBuffer) directly for audio, so
// no AudioContext is needed (creating one per part leaks contexts and fails
// after Chrome's limit of 6).
async function convertAudioToBuffer(content: AudioPart): Promise<ArrayBuffer> {
  const { isLink, src } = resolveContentSource(content.data, 'AudioPart')
  if (isLink) {
    const res = await fetch(src)
    if (!res.ok)
      throw new Error('FailedToGetAudio')
    return res.arrayBuffer()
  }
  return base64ToUint8Array(src).buffer
}

// The Prompt API accepts a Blob directly for images. Using Blob instead of
// createImageBitmap keeps the MIME type and avoids unsupported bitmap formats.
async function convertImageToBlob(content: ImagePart): Promise<Blob> {
  const { isLink, src } = resolveContentSource(content.data, 'ImagePart')
  if (isLink) {
    const res = await fetch(src)
    if (!res.ok)
      throw new Error('FailedToGetImage')
    return res.blob()
  }
  return new Blob([base64ToUint8Array(src)])
}

async function convertXsaiContentToPromptApiContent(content: readonly Content[] | string): Promise<LanguageModelMessageContent[] | string> {
  if (typeof content === 'string') {
    return content
  }

  const promptContent: LanguageModelMessageContent[] = []
  for (const contentItem of content) {
    switch (contentItem.type) {
      case 'audio':
        promptContent.push({
          type: 'audio',
          value: await convertAudioToBuffer(contentItem),
        })
        break
      case 'image':
        promptContent.push({
          type: 'image',
          value: await convertImageToBlob(contentItem),
        })
        break
      case 'text':
        promptContent.push({
          type: 'text',
          value: contentItem.text,
        })
        break
      // Chromium Prompt API only supports text, image, and audio content parts.
    }
  }
  return promptContent
}

async function convertXsaiToPromptApi(input: readonly Message[] | string): Promise<{ promptMessages: LanguageModelMessage[], systemMessage: LanguageModelSystemMessage | null }> {
  const messages: readonly Message[] = typeof input === 'string'
    ? [{ content: input, role: 'user' }]
    : input
  let systemMessage: LanguageModelSystemMessage | null = null
  const promptMessages: LanguageModelMessage[] = []
  let startIndex = 0

  if (messages.length > 0) {
    const possibleSystemMessage = messages[0]
    if (possibleSystemMessage?.role === 'system') {
      systemMessage = {
        content: await convertXsaiContentToPromptApiContent(possibleSystemMessage.content),
        role: 'system',
      }
      startIndex = 1
    }

    for (let i = startIndex; i < messages.length; i++) {
      const messageItem = messages[i]!
      switch (messageItem.role) {
        case 'assistant':
          promptMessages.push({
            content: await convertXsaiContentToPromptApiContent(messageItem.content),
            role: 'assistant',
          })
          break
        case 'user':
          promptMessages.push({
            content: await convertXsaiContentToPromptApiContent(messageItem.content),
            role: 'user',
          })
          break
      }
    }
  }
  return { promptMessages, systemMessage }
}

async function readPromptStream(
  session: LanguageModel,
  promptMessages: LanguageModelMessage[],
  signal: AbortSignal | undefined,
  onChunk: (chunk: string) => void,
): Promise<void> {
  const reader = session.promptStreaming(promptMessages, { signal }).getReader()
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done)
        break
      onChunk(value)
    }
  }
  finally {
    reader.releaseLock()
  }
}

function resolveContentSource(data: string | URL, partType: string): { isLink: boolean, src: string } {
  const src = data instanceof URL ? data.href : data
  if (typeof src !== 'string' || src.length === 0)
    throw new TypeError(`${partType}.dataNotStringOrURL`)
  const isLink = /^(?:https?:|blob:|data:)/i.test(src) || src.startsWith('/') || src.startsWith('./')
  return { isLink, src }
}

function toXSAIError(error: unknown): XSAIError {
  if (XSAIError.isInstance(error))
    return error
  return new XSAIError('model-error', error instanceof Error ? error.message : String(error), { cause: error })
}

export const createChatProvider = (options?: LanguageModelCreateCoreOptions): ChatProvider => {
  const languageModel: XSALanguageModel = async ({ input, signal }) => new ReadableStream<TextEvent>({
    async start(controller) {
      controller.enqueue({ type: 'step.start' })
      let session: LanguageModel | undefined
      let text = ''
      let textStarted = false

      try {
        signal?.throwIfAborted()
        const { promptMessages, systemMessage } = await convertXsaiToPromptApi(input)
        // Create a fresh copy of options for each request to ensure isolated context
        const createOption: LanguageModelCreateOptions = { ...options }
        if (systemMessage)
          createOption.initialPrompts = [systemMessage]
        if (signal)
          createOption.signal = signal
        session = await LanguageModel.create(createOption)

        await readPromptStream(session, promptMessages, signal, (chunk) => {
          if (!textStarted) {
            controller.enqueue({ contentType: 'text', index: 0, type: 'content.start' })
            textStarted = true
          }
          text += chunk
          controller.enqueue({ delta: chunk, index: 0, type: 'text.delta' })
        })

        const content = textStarted ? [{ text, type: 'text' as const }] : []
        if (textStarted)
          controller.enqueue({ content: content[0]!, index: 0, type: 'content.end' })

        const contextUsage = session.contextUsage
        controller.enqueue({
          message: { content, role: 'assistant' },
          reason: 'stop',
          status: 'completed',
          type: 'step.end',
          usage: {
            inputTokens: contextUsage,
            outputTokens: 0,
            totalTokens: contextUsage,
          },
        })
        controller.close()
      }
      catch (error) {
        controller.enqueue({
          error: toXSAIError(error),
          message: { content: textStarted ? [{ text, type: 'text' }] : [], role: 'assistant' },
          status: 'failed',
          type: 'step.end',
        })
        controller.close()
      }
      finally {
        session?.destroy()
      }
    },
  })

  return {
    model: languageModel,
    protocol: 'chat-completions',
  }
}
