import { ChatOpenAI as LangchainChatOpenAI, ChatOpenAIFields, ChatOpenAIResponses } from '@langchain/openai'
import { IMultiModalOption, IVisionChatModal } from '../../../src'

class FlowiseChatOpenAIResponses extends ChatOpenAIResponses {
    override invocationParams(options?: this['ParsedCallOptions']) {
        const params = super.invocationParams(options)
        // LangChain writes null into function tools when strict was left unspecified.
        for (const tool of params.tools ?? []) {
            if (tool.type === 'function' && tool.strict === null) Reflect.deleteProperty(tool, 'strict')
        }
        return params
    }
}

export class ChatOpenAI extends LangchainChatOpenAI implements IVisionChatModal {
    configuredModel: string
    configuredMaxToken?: number
    multiModalOption: IMultiModalOption
    builtInTools: Record<string, any>[] = []
    id: string

    constructor(id: string, fields?: ChatOpenAIFields) {
        super(fields?.useResponsesApi ? { ...fields, responses: new FlowiseChatOpenAIResponses(fields) } : fields)
        this.id = id
        this.configuredModel = fields?.modelName ?? ''
        this.configuredMaxToken = fields?.maxTokens
    }

    setMultiModalOption(multiModalOption: IMultiModalOption): void {
        this.multiModalOption = multiModalOption
    }

    addBuiltInTools(builtInTool: Record<string, any>): void {
        this.builtInTools.push(builtInTool)
    }
}
