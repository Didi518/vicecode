import open from 'open';

import { saveAuth } from './auth';

const LOGIN_TIMEOUT_MS = 5 * 60 * 1000;

type OAuthState = {
  nonce: string;
  port: number;
};

function toBase64Url(input: Uint8Array | string) {
  return Buffer.from(input).toString('base64url');
}

async function createPkceChallenge(verifier: string) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  return toBase64Url(new Uint8Array(digest));
}

function encodeState(state: OAuthState) {
  return toBase64Url(JSON.stringify(state));
}

function decodeState(state: string) {
  const [encoded] = state.split('.');
  if (!encoded) {
    throw new Error('State malformé');
  }

  return JSON.parse(Buffer.from(encoded, 'base64url').toString()) as OAuthState;
}

function getErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : String(error);
}

export async function performLogin() {
  const clerkFrontendApi = process.env.CLERK_FRONTEND_API;
  const clientId = process.env.CLERK_OAUTH_CLIENT_ID;
  const apiUrl = process.env.API_URL ?? 'http://localhost:3000';

  if (!clerkFrontendApi) throw new Error('CLERK_FRONTEND_API non défini');
  if (!clientId) throw new Error('CLERK_OAUTH_CLIENT_ID non défini');

  const nonce = crypto.randomUUID();
  const codeVerifier = toBase64Url(crypto.getRandomValues(new Uint8Array(32)));
  const codeChallenge = await createPkceChallenge(codeVerifier);

  let settled = false;

  return new Promise<{ token: string }>((resolve, reject) => {
    const server = Bun.serve({
      port: 0,
      async fetch(req) {
        const url = new URL(req.url);

        if (url.pathname !== '/callback') {
          return new Response('Introuvable', { status: 404 });
        }

        const error = url.searchParams.get('error');

        if (error) {
          const msg = url.searchParams.get('error_description') ?? error;
          settled = true;
          reject(new Error(`Erreur d'authentification : ${msg}`));
          setTimeout(() => server.stop(), 500);
          return new Response(`Authentification échouée : ${msg}`, { status: 400 });
        }

        const code = url.searchParams.get('code');
        const state = url.searchParams.get('state');

        if (!code || !state) {
          settled = true;
          reject(new Error('Code ou state manquant dans la réponse'));
          setTimeout(() => server.stop(), 500);
          return new Response('Requête invalide', { status: 400 });
        }

        try {
          const payload = decodeState(state);

          if (payload.nonce !== nonce) throw new Error('State invalide');
        } catch (error) {
          settled = true;
          reject(error);
          setTimeout(() => server.stop(), 500);
          return new Response('State invalide', { status: 400 });
        }

        try {
          const redirectUri = `${apiUrl}/auth/callback`;

          const tokenRes = await fetch(`${clerkFrontendApi}/oauth/token`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: new URLSearchParams({
              grant_type: 'authorization_code',
              code,
              redirect_uri: redirectUri,
              client_id: clientId,
              code_verifier: codeVerifier
            })
          });

          if (!tokenRes.ok) {
            const details = await tokenRes.text();
            throw new Error(details || "Échec de l'échange du code");
          }

          const tokenData = (await tokenRes.json()) as { access_token: string };

          settled = true;
          saveAuth({ token: tokenData.access_token });
          resolve({ token: tokenData.access_token });
          setTimeout(() => server.stop(), 500);
          return new Response('Authentification réussie ! Vous pouvez fermer cette fenêtre.', {
            status: 200
          });
        } catch (error) {
          settled = true;
          reject(error);
          const msg = getErrorMessage(error);
          setTimeout(() => server.stop(), 500);
          return new Response(`Authentification échouée: ${msg}`, { status: 400 });
        }
      }
    });

    const port = server.port;
    if (typeof port !== 'number') {
      server.stop();
      reject(new Error("Impossible de démarrer le serveur d'authentification"));
      return;
    }

    const state = encodeState({ nonce, port });
    const redirectUri = `${apiUrl}/auth/callback`;

    const authorizeUrl = new URL(`${clerkFrontendApi}/oauth/authorize`);
    authorizeUrl.searchParams.set('response_type', 'code');
    authorizeUrl.searchParams.set('client_id', clientId);
    authorizeUrl.searchParams.set('redirect_uri', redirectUri);
    authorizeUrl.searchParams.set('scope', 'openid profile email');
    authorizeUrl.searchParams.set('state', state);
    authorizeUrl.searchParams.set('prompt', 'login');
    authorizeUrl.searchParams.set('code_challenge', codeChallenge);
    authorizeUrl.searchParams.set('code_challenge_method', 'S256');

    void open(authorizeUrl.toString());

    setTimeout(() => {
      if (!settled) {
        settled = true;
        server.stop();
        reject(new Error("Timeout lors de l'authentification"));
      }
    }, LOGIN_TIMEOUT_MS);
  });
}
