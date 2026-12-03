import { ChatOpenRouter as LangchainChatOpenRouter } from '@langchain/openrouter'
import { BaseCache } from '@langchain/core/caches'
import { ICommonObject, IMultiModalOption, INode, INodeData, INodeParams } from '../../../src/Interface'
import { getBaseClasses, getCredentialData, getCredentialParam, optionalNumber } from '../../../src/utils'
import { ChatOpenRouter } from './FlowiseChatOpenRouter'

class ChatOpenRouter_ChatModels implements INode {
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
        this.label = 'OpenRouter'
        this.name = 'chatOpenRouter'
        this.version = 2.0
        this.type = 'ChatOpenRouter'
        this.icon = 'openRouter.svg'
        this.category = 'Chat Models'
        this.description = 'Chat with a model through the OpenRouter Chat Completions API'
        this.baseClasses = [this.type, ...getBaseClasses(LangchainChatOpenRouter)]
        this.credential = {
            label: 'Connect Credential',
            name: 'credential',
            type: 'credential',
            credentialNames: ['openRouterApi'],
            optional: true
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
                type: 'string',
                placeholder: 'provider/model',
                description:
                    'Enter a model ID from the <a href="https://openrouter.ai/models" target="_blank" rel="noopener noreferrer">OpenRouter model catalog</a>.'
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
                label: 'Max Completion Tokens',
                name: 'maxTokens',
                type: 'number',
                step: 1,
                optional: true,
                additionalParams: true
            },
            {
                label: 'Top Probability',
                name: 'topP',
                type: 'number',
                step: 0.1,
                optional: true,
                additionalParams: true
            },
            {
                label: 'Frequency Penalty',
                name: 'frequencyPenalty',
                type: 'number',
                step: 0.1,
                optional: true,
                additionalParams: true
            },
            {
                label: 'Presence Penalty',
                name: 'presencePenalty',
                type: 'number',
                step: 0.1,
                optional: true,
                additionalParams: true
            },
            {
                label: 'Timeout',
                name: 'timeout',
                type: 'number',
                step: 1,
                optional: true,
                additionalParams: true
            },
            {
                label: 'Base Path',
                name: 'basepath',
                type: 'string',
                optional: true,
                default: 'https://openrouter.ai/api/v1',
                description: 'Override the OpenRouter API base URL.',
                additionalParams: true
            },
            {
                label: 'Base Options',
                name: 'baseOptions',
                type: 'json',
                optional: true,
                description: 'Default headers to include with every request to the API.',
                additionalParams: true
            }
        ]
    }

    async init(nodeData: INodeData, _: string, options: ICommonObject): Promise<any> {
        const inputs = nodeData.inputs ?? {}
        const credentialData = await getCredentialData(nodeData.credential ?? '', options)
        const apiKey = getCredentialParam('openRouterApiKey', credentialData, nodeData)
        const baseOptions = inputs.baseOptions
        let headers: Record<string, string> | undefined
        if (baseOptions) {
            try {
                headers = typeof baseOptions === 'string' ? JSON.parse(baseOptions) : baseOptions
            } catch (error) {
                throw new Error("Invalid JSON in the ChatOpenRouter's Base Options: " + error)
            }
        }

        const model = new ChatOpenRouter(nodeData.id, {
            model: inputs.modelName as string,
            apiKey,
            baseURL: (inputs.basepath as string)?.trim().replace(/\/+$/, '') || undefined,
            headers,
            siteName: '',
            siteUrl: '',
            temperature: optionalNumber(inputs.temperature),
            topP: optionalNumber(inputs.topP),
            frequencyPenalty: optionalNumber(inputs.frequencyPenalty),
            presencePenalty: optionalNumber(inputs.presencePenalty),
            maxTokens: optionalNumber(inputs.maxTokens),
            timeout: optionalNumber(inputs.timeout),
            streaming: inputs.streaming !== false && inputs.streaming !== 'false',
            cache: inputs.cache as BaseCache
        })

        const multiModalOption: IMultiModalOption = {
            image: {
                allowImageUploads: inputs.allowImageUploads === true || inputs.allowImageUploads === 'true'
            }
        }

        model.setMultiModalOption(multiModalOption)
        return model
    }
}

module.exports = { nodeClass: ChatOpenRouter_ChatModels }
