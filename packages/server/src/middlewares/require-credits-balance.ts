import { createMiddleware } from 'hono/factory';

import { getAvailableCreditsBalance } from '../lib/polar';
import type { AuthenticatedEnv } from './require-auth';

export const requireCreditsBalance = createMiddleware<AuthenticatedEnv>(async (c, next) => {
  try {
    const userId = c.get('userId');
    const creditsBalance = await getAvailableCreditsBalance(userId);

    if (creditsBalance <= 0) {
      return c.json(
        { error: 'Crédits insuffisants. Utiliser /upgrade pour acheter des crédits.' },
        402
      );
    }

    await next();
  } catch (error) {
    return c.json({ error: 'Impossible de vérifier le solde des crédits.' }, 503);
  }
});
