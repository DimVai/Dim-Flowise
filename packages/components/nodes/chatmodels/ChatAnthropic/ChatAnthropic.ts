import { AnthropicInput, ChatAnthropic as LangchainChatAnthropic } from '@langchain/anthropic'
import { BaseCache } from '@langchain/core/caches'
import { BaseLLMParams } from '@langchain/core/language_models/llms'
import { ICommonObject, IMultiModalOption, INode, INodeData, INodeOptionsValue, INodeParams } from '../../../src/Interface'
import { getBaseClasses, getCredentialData, getCredentialParam, optionalNumber } from '../../../src/utils'
import { ChatAnthropic } from './FlowiseChatAnthropic'
import { getModels, MODEL_TYPE } from '../../../src/modelLoader'
import { getDefaultModelFor } from '../../../src/defaultChatModel'

class ChatAnthropic_ChatModels implements INode {
    label: string
    name: string
    version: number
    type: string
    icon: string
    category: string
    description: string
    baseClasses: string[]
    credential: INodeParams
    inputs: INodeParams[]

    constructor() {
        this.label = 'Anthropic Claude'
        this.name = 'chatAnthropic'
        this.version = 8.1
        this.type = 'ChatAnthropic'
        this.icon = 'Anthropic.svg'
        this.category = 'Chat Models'
        this.description = 'Wrapper around ChatAnthropic large language models that use the Chat endpoint'
        this.baseClasses = [this.type, ...getBaseClasses(LangchainChatAnthropic)]
        this.credential = {
            label: 'Connect Credential',
            name: 'credential',
            type: 'credential',
            credentialNames: ['anthropicApi']
        }
        this.inputs = [
            {
                label: 'Cache',
                name: 'cache',
                type: 'BaseCache',
                optional: true
            },
            {
                label: 'Model Name',
                name: 'modelName',
                type: 'asyncOptions',
                loadMethod: 'listModels',
                default: getDefaultModelFor('anthropic')
            },
            {
                label: 'Temperature',
                name: 'temperature',
                type: 'number',
                step: 0.1,
                optional: true
            },
            {
                label: 'Streaming',
                name: 'streaming',
                type: 'boolean',
                default: true,
                optional: true,
                additionalParams: true
            },
            {
                label: 'Allow Image Uploads',
                name: 'allowImageUploads',
                type: 'boolean',
                description:
                    'Allow image input. Refer to the <a href="https://docs.flowiseai.com/using-flowise/uploads#image" target="_blank">docs</a> for more details.',
                default: false,
                optional: true
            },
            {
                label: 'Thinking Mode',
                name: 'thinkingMode',
                type: 'options',
                description: 'Choose how Claude uses thinking. Provider Default omits the thinking parameter.',
                options: [
                    { label: 'Provider Default', name: 'default' },
                    { label: 'Adaptive', name: 'adaptive' },
                    { label: 'Enabled with Budget', name: 'enabled' },
                    { label: 'Disabled', name: 'disabled' }
                ],
                optional: true,
                additionalParams: true
            },
            {
                label: 'Thinking Budget (Tokens)',
                name: 'budgetTokens',
                type: 'number',
                step: 1,
                default: 1024,
                additionalParams: true,
                show: { thinkingMode: 'enabled' }
            },
            {
                label: 'Thinking Effort',
                description: 'Control how much effort the model spends on a response. Leave blank to use the model default.',
                name: 'thinkingEffort',
                type: 'options',
                optional: true,
                options: [
                    {
                        label: 'Low',
                        name: 'low'
                    },
                    {
                        label: 'Medium',
                        name: 'medium'
                    },
                    {
                        label: 'High',
                        name: 'high'
                    },
                    {
                        label: 'X-High',
                        name: 'xhigh',
                        description: 'Available on supported models.'
                    },
                    {
                        label: 'Max',
                        name: 'max',
                        description: 'Use the highest effort. Available on supported models.'
                    }
                ],
                additionalParams: true
            },
            {
                label: 'Max Tokens',
                name: 'maxTokensToSample',
                type: 'number',
                step: 1,
                optional: true,
                additionalParams: true
            },
            {
                label: 'Top P',
                name: 'topP',
                type: 'number',
                step: 0.1,
                optional: true,
                additionalParams: true
            },
            {
                label: 'Top K',
                name: 'topK',
                type: 'number',
                step: 0.1,
                optional: true,
                additionalParams: true
            }
        ]
    }

    //@ts-ignore
    loadMethods = {
        async listModels(): Promise<INodeOptionsValue[]> {
            return await getModels(MODEL_TYPE.CHAT, 'chatAnthropic')
        }
    }

    async init(nodeData: INodeData, _: string, options: ICommonObject): Promise<any> {
        const modelName = nodeData.inputs?.modelName as string
        const streaming = nodeData.inputs?.streaming as boolean
        const cache = nodeData.inputs?.cache as BaseCache
        const extendedThinking = nodeData.inputs?.extendedThinking as boolean
        const adaptiveThinking = nodeData.inputs?.adaptiveThinking as boolean
        // The SDK forwards effort verbatim, but its current type omits xhigh.
        const thinkingEffort = nodeData.inputs?.thinkingEffort as NonNullable<AnthropicInput['outputConfig']>['effort']

        const credentialData = await getCredentialData(nodeData.credential ?? '', options)
        const anthropicApiKey = getCredentialParam('anthropicApiKey', credentialData, nodeData)

        const allowImageUploads = nodeData.inputs?.allowImageUploads as boolean

        const obj: Partial<AnthropicInput> & BaseLLMParams & { anthropicApiKey?: string } = {
            modelName,
            anthropicApiKey,
            maxTokens: optionalNumber(nodeData.inputs?.maxTokensToSample),
            streaming: streaming ?? true
        }

        if (cache) obj.cache = cache
        if (thinkingEffort) obj.outputConfig = { effort: thinkingEffort }

        // Saved configurations may use the two original thinking switches.
        let thinkingMode = nodeData.inputs?.thinkingMode
        if (!thinkingMode && adaptiveThinking) thinkingMode = 'adaptive'
        if (!thinkingMode && extendedThinking) thinkingMode = 'enabled'
        if (thinkingMode === 'enabled') {
            obj.thinking = { type: 'enabled', budget_tokens: optionalNumber(nodeData.inputs?.budgetTokens) ?? 1024 }
        } else if (thinkingMode === 'adaptive' || thinkingMode === 'disabled') {
            obj.thinking = { type: thinkingMode }
        }

        // Forward the user's sampling values even in thinking mode. An unset thinking mode
        // must also override LangChain's implicit { type: 'disabled' } in the HTTP body.
        obj.invocationKwargs = {
            thinking: obj.thinking,
            temperature: optionalNumber(nodeData.inputs?.temperature),
            top_p: optionalNumber(nodeData.inputs?.topP),
            top_k: optionalNumber(nodeData.inputs?.topK)
        }

        const multiModalOption: IMultiModalOption = {
            image: {
                allowImageUploads: allowImageUploads ?? false
            }
        }

        const model = new ChatAnthropic(nodeData.id, obj)
        model.setMultiModalOption(multiModalOption)
        return model
    }
}

module.exports = { nodeClass: ChatAnthropic_ChatModels }
