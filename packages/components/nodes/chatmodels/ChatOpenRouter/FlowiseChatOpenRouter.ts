import { ChatOpenRouter as LangchainChatOpenRouter, ChatOpenRouterCallOptions, ChatOpenRouterInput } from '@langchain/openrouter'
import { BaseMessage } from '@langchain/core/messages'
import { CallbackManagerForLLMRun } from '@langchain/core/callbacks/manager'
import { ChatGenerationChunk, ChatResult } from '@langchain/core/outputs'
import { IMultiModalOption, IVisionChatModal } from '../../../src'

interface FlowiseOpenRouterInput extends ChatOpenRouterInput {
    streaming: boolean
    headers?: Record<string, string>
    timeout?: number
}

export class ChatOpenRouter extends LangchainChatOpenRouter implements IVisionChatModal {
    configuredModel: string
    configuredMaxToken?: number
    multiModalOption: IMultiModalOption
    id: string

    private readonly headers?: Record<string, string>
    private readonly requestTimeout?: number

    constructor(id: string, fields: FlowiseOpenRouterInput) {
        super(fields)
        this.id = id
        this.configuredModel = this.model
        this.configuredMaxToken = this.maxTokens
        this.disableStreaming = !fields.streaming
        this.headers = fields.headers
        this.requestTimeout = fields.timeout
    }

    protected override buildHeaders(): Record<string, string> {
        return { ...super.buildHeaders(), ...this.headers }
    }

    protected override _separateRunnableConfigFromCallOptionsCompat(options?: Partial<ChatOpenRouterCallOptions>) {
        const timeout = options?.timeout ?? this.requestTimeout
        return super._separateRunnableConfigFromCallOptionsCompat(timeout ? { ...options, timeout } : options)
    }

    override invocationParams(options: this['ParsedCallOptions']) {
        const { max_tokens, ...params } = super.invocationParams(options)
        return { ...params, max_completion_tokens: max_tokens }
    }

    override async _generate(
        messages: BaseMessage[],
        options: this['ParsedCallOptions'],
        runManager?: CallbackManagerForLLMRun
    ): Promise<ChatResult> {
        if (this.disableStreaming) return super._generate(messages, options, runManager)

        // Chatflows can invoke a model with token callbacks instead of calling stream().
        let generation: ChatGenerationChunk | undefined
        for await (const chunk of this._streamResponseChunks(messages, options, runManager)) {
            generation = generation ? generation.concat(chunk) : chunk
        }
        if (!generation) throw new Error('OpenRouter returned an empty stream')
        return { generations: [generation] }
    }

    setMultiModalOption(multiModalOption: IMultiModalOption): void {
        this.multiModalOption = multiModalOption
    }
}
