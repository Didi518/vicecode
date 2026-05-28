import type { LanguageModelUsage } from 'ai';

import {
  SUPPORTED_CHAT_MODELS,
  findSupportedChatModel,
  type ModelPricing
} from '@nightcode/shared';

type CalculateCreditsForUsageParams = {
  provider: string;
  model: string;
  usage: LanguageModelUsage;
};

type BillableUsage = {
  credits: number;
};

type TokenCounts = {
  inputTokens: number;
  outputTokens: number;
};

const TOKENS_PER_MILLION = 1_000_000;
const USD_PER_CREDIT = 0.01;

function getTokenCount(usage: LanguageModelUsage): TokenCounts {
  const inputTokens = usage.inputTokens;
  const outputTokens = usage.outputTokens;

  if (
    inputTokens == null ||
    outputTokens == null ||
    !Number.isFinite(inputTokens) ||
    !Number.isFinite(outputTokens) ||
    !Number.isInteger(inputTokens) ||
    !Number.isInteger(outputTokens) ||
    inputTokens < 0 ||
    outputTokens < 0
  ) {
    throw new Error('Tokens manquants');
  }

  return { inputTokens, outputTokens };
}

function getModelPricing(provider: string, model: string): ModelPricing {
  const supportedModel = findSupportedChatModel(model);

  if (!supportedModel || supportedModel.provider !== provider) {
    if (SUPPORTED_CHAT_MODELS.some((supportedModel) => supportedModel.provider === provider)) {
      throw new Error(`Modèle non supporté pour le fournisseur ${provider}`);
    }

    throw new Error(`Fournisseur non supporté: ${model}`);
  }

  return supportedModel.pricing;
}

function estimateCostUsd({ inputTokens, outputTokens }: TokenCounts, pricing: ModelPricing) {
  return (
    (inputTokens * pricing.inputUsdPerMillionTokens +
      outputTokens * pricing.outputUsdPerMillionTokens) /
    TOKENS_PER_MILLION
  );
}

function convertUsdToCredits(estimatedCostUsd: number) {
  if (estimatedCostUsd <= 0) {
    return 0;
  }

  return Math.max(1, Math.ceil(estimatedCostUsd / USD_PER_CREDIT));
}

export function calculateCreditsForUsage({
  provider,
  model,
  usage
}: CalculateCreditsForUsageParams): BillableUsage {
  const tokenCounts = getTokenCount(usage);
  const pricing = getModelPricing(provider, model);
  const estimatedCostUsd = estimateCostUsd(tokenCounts, pricing);
  const credits = convertUsdToCredits(estimatedCostUsd);

  return { credits };
}
