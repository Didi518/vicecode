import { createMiddleware } from 'hono/factory';

import { authenticateOAuthRequest } from '../lib/auth';

export type AuthenticatedEnvironment = {
  Variables: {
    userId: string;
  };
};

export const requireAuth = createMiddleware<AuthenticatedEnvironment>(async (c, next) => {
  try {
    const auth = await authenticateOAuthRequest(c.req.raw);
    if (!auth) {
      return c.json({ error: 'Non autorisé. Utiliser la commande /connexion pour continuer' }, 401);
    }

    c.set('userId', auth.userId);
    await next();
  } catch (error) {
    return c.json({ error: 'Non autorisé. Utiliser la commande /connexion pour continuer' }, 401);
  }
});
