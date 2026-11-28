import { APICallError, RetryError } from 'ai';

export function getAIErrorMessage(error: unknown): string {
  if (RetryError.isInstance(error)) {
    return getAIErrorMessage(error.lastError);
  }

  if (error !== null && typeof error === 'object' && 'error' in error) {
    const details = error.error;

    if (details !== null && typeof details === 'object') {
      const code = 'code' in details ? details.code : undefined;
      const type = 'type' in details ? details.type : undefined;

      if (
        code === 'credit_balance_exhausted' ||
        code === 'insufficient_quota' ||
        type === 'insufficient_quota'
      ) {
        return 'Solde ou quota du fournisseur IA insuffisant.';
      }
    }
  }

  if (error instanceof Error) {
    const message = error.message.toLowerCase();

    if (
      message.includes('insufficient_quota') ||
      message.includes('exceeded your current quota') ||
      message.includes('credit balance') ||
      message.includes('billing_hard_limit')
    ) {
      return 'Solde ou quota du fournisseur IA insuffisant.';
    }
  }

  if (APICallError.isInstance(error)) {
    const message = error.message.toLowerCase();

    if (
      message.includes('credit balance') ||
      message.includes('insufficient_quota') ||
      error.statusCode === 402
    ) {
      return 'Solde ou quota du fournisseur IA insuffisant.';
    }

    switch (error.statusCode) {
      case 401:
      case 403:
        return 'Authentification auprès du fournisseur IA impossible.';

      case 413:
        return 'Requête trop volumineuse pour ce fournisseur IA. Ouvrez une nouvelle session ou réduisez le contexte.';

      case 429:
        return 'Limite de requêtes atteinte. Réessayez ultérieurement.';

      case 400:
        return 'Requête refusée par le fournisseur IA.';

      case 404:
        return 'Modèle IA indisponible.';

      case 500:
      case 502:
      case 503:
      case 504:
        return 'Fournisseur IA temporairement indisponible.';
    }
  }

  return 'Une erreur est survenue pendant la génération.';
}
