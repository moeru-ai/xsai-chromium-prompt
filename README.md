# xsAI 🦖 Chromium Prompt API Provider

A special [Chromium Prompt API](https://developer.chrome.com/docs/ai/prompt-api) provider for [`xsai`](https://github.com/moeru-ai/xsai), the extra-small AI SDK. Capable of performing tasks of text generations right in the Chromium-based browser (due to
AI on Chrome)

<!-- automd:badges name="xsai" provider="badgen" color="cyan" license bundlephobia -->

[![npm version](https://flat.badgen.net/npm/v/xsai-chromium-prompt?color=cyan)](https://npmjs.com/package/xsai-chromium-prompt)
[![npm downloads](https://flat.badgen.net/npm/dm/xsai-chromium-prompt?color=cyan)](https://npm.chart.dev/xsai-chromium-prompt)
[![bundle size](https://flat.badgen.net/bundlephobia/minzip/xsai-chromium-prompt?color=cyan)](https://bundlephobia.com/package/xsai-chromium-prompt)
[![license](https://flat.badgen.net/github/license/moeru-ai/xsai-chromium-prompt?color=cyan)](https://github.com/moeru-ai/xsai-chromium-prompt/blob/main/LICENSE)

<!-- /automd -->

xsAI Chromium Prompt API Provider aligned the API of xsAI:

```ts
import { generateText } from '@xsai/generate-text'
import { checkPromptAvailability, createChatProvider } from 'xsai-chromium-prompt'

const existence = checkPromptExistSync()

const availability = await checkPromptAvailability()
if (availability === 'available') {
  const chatProvider = createChatProvider()
  const { text } = await generateText({
    ...chatProvider.chat(),
    messages: [{
      content: 'Why is the sky blue?',
      role: 'user'
    }]
  })
}
```

## Functions

### `checkPromptExistSync(): boolean`

No arguments. It returns a bool value and performs a basic check to see if the Prompt API is available. It will work as expected in the most of the circumstances.

### `checkPromptAvailability(options?: LanguageModelCreateCoreOptions): Promise<Availability>`

The argument is the same as that of `LanguageModel.availability()` from the [Prompt API](https://developer.chrome.com/docs/ai/get-started#model_download). The return is same as that too. It can check the availability

### `downloadModel(onProgress?: (progress: number) => void, options?: LanguageModelCreateCoreOptions): Promise<Availability>`

The first argument is the function to get the download progress on time. The second argument is the same as that of `LanguageModel.availability()` from the [Prompt API](https://developer.chrome.com/docs/ai/get-started#model_download). The return is the same as that too. It can start to download the model or check the status of downloading including download progress

### `createChatProvider = (options?: LanguageModelCreateCoreOptions): ChatProvider`

The argument is basically the same as that of `LanguageModel.create()` from the [Prompt API](https://developer.chrome.com/docs/ai/prompt-api#create_a_session), expect `signal` and `monitor`. It returns a xsai 0.x `ChatProvider` of Prompt API.

## Features

`xsai-chromium-prompt` is just a wrapper for [🦖 Chromium Prompt API](https://developer.chrome.com/docs/ai/prompt-api). It enables  `xsai` to interface with Gemini Nano in Chrome. Text is the only available sub-provider due to the limitation of AI on Chrome, which means that it can only create a provider for `@xsai/generate-text` and `@xsai/stream-text`.

### Runtime-agnostic

`xsai-chromium-prompt` requires Chromium-based browsers that meets the [hardware requirements](https://developer.chrome.com/docs/ai/prompt-api#hardware-requirements) to deploy Gemini Nano.

## Known Issues

### `downloadModel`

When using the Prompt API download monitor, the progress callback does not return `1.0` upon completion. Instead, it stops at a value slightly below 1.0 (e.g., `0.97`), even though the download has finished successfully. Since that, the `onProgress` arguement will has the same problem that the last call of this function will return a value slightly below 1.0 (e.g., `0.97`) too.

To solve this problem, you can utillize a lifecycle hook to run `checkPromptAvailability` that detects the availability. When the availability is `available`, set the progress to 1.
The code of the playground gives an example.

### `createChatProvider`

If the availability of the Prompt API is downloadable, the Gemini Nano model file will be downloaded after the `generateText()` or `streamText()` is called.

## Usage

### Install

<!-- automd:pm-install name="xsai" auto=false -->

```sh
# npm
npm install xsai-chromium-prompt

# yarn
yarn add xsai-chromium-prompt

# pnpm
pnpm install xsai-chromium-prompt

# bun
bun install xsai-chromium-prompt

```
<!-- /automd -->

### Multimodal

The Chromium Prompt API's LLM supports multimodal inputs, including image and audio. To enable these capabilities, developers must explicitly declare the expected input types when initializing the chat provider.

For example
```ts
const chatProvider = createChatProvider({
  expectedInputs: [{ type: 'audio' }, { type: 'image' }]
})
```

### Examples [(see above)](#xsai--chromium-prompt-api-provider)

### Status

xsAI [Chromium Prompt API](https://developer.chrome.com/docs/ai/prompt-api) is currently in an early stage of development and may introduce breaking changes at any time.

## License

[MIT](LICENSE.md)
