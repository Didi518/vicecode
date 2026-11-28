import { groq } from '@ai-sdk/groq';
import type { LanguageModel } from 'ai';
import { openai } from '@ai-sdk/openai';
import { google } from '@ai-sdk/google';
import { anthropic } from '@ai-sdk/anthropic';
import { openrouter } from '@openrouter/ai-sdk-provider';
import type { ProviderOptions } from '@ai-sdk/provider-utils';

import {
  findSupportedChatModel,
  type SupportedChatModel,
  type SupportedChatModelId,
  type SupportedProvider
} from '@nightcode/shared';

type AnthropicModelId = Extract<SupportedChatModel, { provider: 'anthropic' }>['id'];
type OpenAIModelId = Extract<SupportedChatModel, { provider: 'openai' }>['id'];
type GoogleModelId = Extract<SupportedChatModel, { provider: 'google' }>['id'];
type GroqModelId = Extract<SupportedChatModel, { provider: 'groq' }>['id'];
type OpenRouterModelId = Extract<SupportedChatModel, { provider: 'openrouter' }>['id'];

type ResolvedModel = {
  model: LanguageModel;
  provider: SupportedProvider;
  modelId: SupportedChatModelId;
  providerOptions?: ProviderOptions;
};

const ANTHROPIC_PROVIDER_OPTIONS: Partial<Record<AnthropicModelId, ProviderOptions>> = {
  'claude-opus-4-6': {
    anthropic: {
      thinking: {
        type: 'enabled',
        budgetTokens: 10000
      }
    }
  },
  'claude-sonnet-4-6': {
    anthropic: {
      thinking: {
        type: 'enabled',
        budgetTokens: 10000
      }
    }
  }
};

const OPENAI_PROVIDER_OPTIONS: Partial<Record<OpenAIModelId, ProviderOptions>> = {
  'gpt-5.4': {
    openai: {
      reasoningEffort: 'medium',
      reasoningSummary: 'detailed'
    }
  }
};

function assertUnsupportedProvider(provider: never): never {
  throw new Error(`Provider non supporté: ${provider}`);
}

function resolveAnthropicModel(modelId: AnthropicModelId): ResolvedModel {
  return {
    model: anthropic(modelId),
    provider: 'anthropic',
    modelId,
    providerOptions: ANTHROPIC_PROVIDER_OPTIONS[modelId]
  };
}

function resolveOpenAIModel(modelId: OpenAIModelId): ResolvedModel {
  return {
    model: openai(modelId),
    provider: 'openai',
    modelId,
    providerOptions: OPENAI_PROVIDER_OPTIONS[modelId]
  };
}

function resolveGoogleModel(modelId: GoogleModelId): ResolvedModel {
  return {
    model: google(modelId),
    provider: 'google',
    modelId,
    providerOptions: {
      google: {
        thinkingConfig: {
          thinkingLevel: 'medium',
          includeThoughts: true
        }
      }
    }
  };
}

function resolveGroqModel(modelId: GroqModelId): ResolvedModel {
  return {
    model: groq(modelId),
    provider: 'groq',
    modelId,
    providerOptions: {
      groq: {
        reasoningEffort: 'medium',
        reasoningFormat: 'parsed',
        parallelToolCalls: false
      }
    }
  };
}

function resolveOpenRouterModel(modelId: OpenRouterModelId): ResolvedModel {
  return {
    model: openrouter(modelId),
    provider: 'openrouter',
    modelId,
    providerOptions: {}
  };
}

function resolveSupportedChatModel(model: SupportedChatModel): ResolvedModel {
  const provider = model.provider;

  switch (provider) {
    case 'anthropic':
      return resolveAnthropicModel(model.id);

    case 'openai':
      return resolveOpenAIModel(model.id);

    case 'google':
      return resolveGoogleModel(model.id);

    case 'groq':
      return resolveGroqModel(model.id);

    case 'openrouter':
      return resolveOpenRouterModel(model.id);

    default:
      return assertUnsupportedProvider(provider);
  }
}

export function isSupportedChatModel(modelId: string): modelId is SupportedChatModelId {
  return !!findSupportedChatModel(modelId);
}

export function resolveChatModel(modelId: string): ResolvedModel {
  const model = findSupportedChatModel(modelId);
  if (!model) {
    throw new Error(`Modèle non supporté: ${modelId}`);
  }

  return resolveSupportedChatModel(model);
}
