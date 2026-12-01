import { ChatGoogle, type ChatGoogleParams } from '@langchain/google'
import type { BaseMessage } from '@langchain/core/messages'
import type { CallbackManagerForLLMRun } from '@langchain/core/callbacks/manager'
import type { ChatGeneration } from '@langchain/core/outputs'
import type { IMultiModalOption, IVisionChatModal } from '../../../src/Interface'

type ThinkingConfig = ReturnType<ChatGoogle['invocationParams']>['generationConfig']['thinkingConfig']

// Flowise consumes inline image metadata for artifacts and displays thoughts separately from answer text.
function adaptGeneration(generation: ChatGeneration) {
    const { message } = generation
    if (!Array.isArray(message.content)) return
    const inlineImages = []
    for (const [index, block] of message.content.entries()) {
        if (block.type === 'inlineData' && block.inlineData) {
            inlineImages.push({ type: 'gemini_inline_data', ...block.inlineData })
        } else if (block.type === 'text' && block.thought) {
            message.content[index] = { type: 'reasoning', reasoning: block.text, thoughtSignature: block.thoughtSignature }
        }
    }
    if (inlineImages.length) message.response_metadata = { ...message.response_metadata, inlineData: inlineImages }
    generation.text = message.text
}

export class ChatGoogleGenerativeAI extends ChatGoogle implements IVisionChatModal {
    configuredModel: string
    configuredMaxToken?: number
    multiModalOption: IMultiModalOption

    constructor(public id: string, fields: ChatGoogleParams, private readonly flowThinking: ThinkingConfig) {
        super(fields)
        this.configuredModel = fields.model
        this.configuredMaxToken = fields.maxOutputTokens
    }

    override invocationParams(options: this['ParsedCallOptions']) {
        const params = super.invocationParams(options)
        // The upstream converter translates levels to budgets for some model names.
        if (this.flowThinking) params.generationConfig.thinkingConfig = this.flowThinking
        return params
    }

    override async _generate(messages: BaseMessage[], options: this['ParsedCallOptions'], runManager?: CallbackManagerForLLMRun) {
        const result = await super._generate(messages, options, runManager)
        if (!this.streaming) result.generations.forEach(adaptGeneration)
        return result
    }

    override async *_streamResponseChunks(
        messages: BaseMessage[],
        options: this['ParsedCallOptions'],
        runManager?: CallbackManagerForLLMRun
    ) {
        for await (const chunk of super._streamResponseChunks(messages, options)) {
            adaptGeneration(chunk)
            yield chunk
            await runManager?.handleLLMNewToken(chunk.text, undefined, undefined, undefined, undefined, { chunk })
        }
    }

    setMultiModalOption(multiModalOption: IMultiModalOption): void {
        this.multiModalOption = multiModalOption
    }
}
