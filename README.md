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
import { generateText } from '@xsai/text'
import { checkPromptAvailability, checkPromptExistSync, createLanguageModel } from 'xsai-chromium-prompt'

const existence = checkPromptExistSync()

const availability = await checkPromptAvailability()
if (availability === 'available') {
  const model = createLanguageModel()
  const { text } = await generateText(model, {
    input: [{
      content: 'Why is the sky blue?',
      role: 'user',
    }],
  })
}
```

## Functions

### `checkPromptExistSync(): boolean`

No arguments. It returns a bool value and performs a basic check to see if the Prompt API is available. It will work as expected in the most of the circumstances.

### `checkPromptAvailability(options?: LanguageModelCreateCoreOptions): Promise<Availability>`

The argument is the same as that of `LanguageModel.availability()` from the [Prompt API](https://developer.chrome.com/docs/ai/get-started#model_download). The return is the same as that too. It checks Prompt API availability and returns `'unavailable'` if the check fails.

### `downloadModel(onProgress?: (progress: number) => void, options?: LanguageModelCreateCoreOptions): Promise<Availability>`

The first argument is the function to get the download progress on time. The second argument is the same as that of `LanguageModel.availability()` from the [Prompt API](https://developer.chrome.com/docs/ai/get-started#model_download). The return is the same as that too. It can start to download the model or check the status of downloading including download progress

### `createLanguageModel(options?: LanguageModelCreateCoreOptions): LanguageModel`

The argument is basically the same as that of `LanguageModel.create()` from the [Prompt API](https://developer.chrome.com/docs/ai/prompt-api#create_a_session), except `signal` and `monitor`. It returns an xsai 1.0 `LanguageModel` for the Prompt API.

## Features

`xsai-chromium-prompt` is a wrapper for the [🦖 Chromium Prompt API](https://developer.chrome.com/docs/ai/prompt-api). It enables `xsai` to interface with Gemini Nano in Chrome through `@xsai/text`'s text generation APIs. The Prompt API session can accept multimodal inputs (text, image, and audio) when supported by the browser and configured via `expectedInputs`.

### Runtime-agnostic

`xsai-chromium-prompt` requires Chromium-based browsers that meets the [hardware requirements](https://developer.chrome.com/docs/ai/prompt-api#hardware-requirements) to deploy Gemini Nano.

## Known Issues

### `createLanguageModel`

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
pnpm add xsai-chromium-prompt

# bun
bun install xsai-chromium-prompt

```
<!-- /automd -->

### Multimodal

The Chromium Prompt API's LLM supports multimodal inputs, including image and audio. To enable these capabilities, developers must explicitly declare the expected input types, and **use the same options for `checkPromptAvailability()`, `downloadModel()`, and `createLanguageModel()`**. Otherwise the availability status can report `available` for a text-only model while a multimodal session fails with `NotSupportedError`, or downloads the wrong model. Note that audio input also requires a GPU.

For example
```ts
const options = {
  expectedInputs: [{ type: 'audio' }, { type: 'image' }]
}

await checkPromptAvailability(options)
await downloadModel(progress => console.log(progress), options)
const model = createLanguageModel(options)
```

### Examples [(see above)](#xsai--chromium-prompt-api-provider)

### Status

xsAI [Chromium Prompt API](https://developer.chrome.com/docs/ai/prompt-api) is currently in an early stage of development and may introduce breaking changes at any time.

## License

[MIT](LICENSE)
