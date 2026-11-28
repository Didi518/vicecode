import { createMiddleware } from 'hono/factory';

import { authenticateOAuthRequest } from '../lib/auth';

export type AuthenticatedEnv = {
  Variables: {
    userId: string;
  };
};

export const requireAuth = createMiddleware<AuthenticatedEnv>(async (c, next) => {
  try {
    const auth = await authenticateOAuthRequest(c.req.raw);

    if (!auth) {
      return c.json({ error: 'Non autorisé. Utiliser la commande /connexion pour continuer' }, 401);
    }

    const allowedUserId = process.env.ALLOWED_USER_ID;

    if (process.env.NODE_ENV === 'production' && !allowedUserId) {
      return c.json({ error: 'Configuration serveur invalide.' }, 500);
    }

    if (allowedUserId && auth.userId !== allowedUserId) {
      return c.json({ error: 'Accès interdit à cette instance Nightcode.' }, 403);
    }

    c.set('userId', auth.userId);
    await next();
  } catch (error) {
    return c.json({ error: 'Non autorisé. Utiliser la commande /connexion pour continuer' }, 401);
  }
});
