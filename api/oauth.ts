import type { VercelRequest, VercelResponse } from '@vercel/node';
import { randomBytes } from 'node:crypto';
import {
  DEFAULT_FIREBASE_PROJECT_ID,
  DEFAULT_FIREBASE_WEB_API_KEY,
  getRequestOrigin,
  isEmailAllowedForMcp,
  signOAuthPayload,
  verifyFirebaseIdToken,
  verifyOAuthPayload,
  verifyPkceS256,
} from './_mcpAuth.js';

const ACCESS_TOKEN_TTL_SECONDS = 3600; // 1 hora
const REFRESH_TOKEN_TTL_SECONDS = 90 * 24 * 3600; // 90 dias
const AUTH_CODE_TTL_SECONDS = 300; // 5 minutos

function isValidRedirectUri(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'https:') return true;
    if (
      parsed.protocol === 'http:' &&
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')
    ) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function parseBody(req: VercelRequest): Record<string, string> {
  if (!req.body) return {};
  if (typeof req.body === 'string') {
    const trimmed = req.body.trim();
    if (trimmed.startsWith('{')) {
      try {
        return JSON.parse(trimmed);
      } catch {
        return {};
      }
    }
    const params = new URLSearchParams(trimmed);
    const out: Record<string, string> = {};
    params.forEach((v, k) => {
      out[k] = v;
    });
    return out;
  }
  return req.body as Record<string, string>;
}

function renderAuthorizeHtml(params: {
  origin: string;
  clientId: string;
  redirectUri: string;
  state: string;
  codeChallenge: string;
  codeChallengeMethod: string;
  scope: string;
}): string {
  const safeClient = escapeHtml(params.clientId || 'Assistente MCP');
  const firebaseConfigJson = JSON.stringify({
    apiKey: DEFAULT_FIREBASE_WEB_API_KEY,
    authDomain:
      params.origin.includes('painel-de-estudo-sage.vercel.app') ||
      params.origin.includes('painel-do-estudante.vercel.app')
        ? new URL(params.origin).host
        : `${DEFAULT_FIREBASE_PROJECT_ID}.firebaseapp.com`,
    projectId: DEFAULT_FIREBASE_PROJECT_ID,
  });

  const oauthPayloadJson = JSON.stringify({
    client_id: params.clientId,
    redirect_uri: params.redirectUri,
    state: params.state,
    code_challenge: params.codeChallenge,
    code_challenge_method: params.codeChallengeMethod,
    scope: params.scope,
  });

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Conectar Painel do Estudante (MCP)</title>
  <style>
    :root { color-scheme: light dark; }
    body {
      margin: 0;
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background: #f7f6f3;
      color: #191919;
      padding: 16px;
    }
    @media (prefers-color-scheme: dark) {
      body { background: #191919; color: #ededed; }
      .card { background: #232323 !important; border-color: #333 !important; }
      .muted { color: #a3a3a3 !important; }
      .pill { background: #2d2d2d !important; color: #d4d4d4 !important; }
      .btn-secondary { background: #2d2d2d !important; color: #ededed !important; border-color: #404040 !important; }
    }
    .card {
      width: 100%;
      max-width: 420px;
      background: #ffffff;
      border: 1px solid #e5e4e0;
      border-radius: 14px;
      padding: 28px;
      box-shadow: 0 8px 30px rgba(0, 0, 0, 0.06);
    }
    h1 { font-size: 20px; margin: 0 0 8px; }
    p { font-size: 14px; line-height: 1.5; margin: 0 0 16px; }
    .muted { color: #666; }
    .pill {
      display: inline-block;
      font-size: 12px;
      background: #f1f0ec;
      color: #444;
      padding: 4px 10px;
      border-radius: 999px;
      margin-bottom: 16px;
    }
    .btn {
      width: 100%;
      padding: 12px 16px;
      border-radius: 10px;
      border: 1px solid transparent;
      font-size: 14px;
      font-weight: 600;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
    }
    .btn-primary { background: #2563eb; color: #fff; }
    .btn-primary:disabled { opacity: 0.6; cursor: wait; }
    .btn-secondary {
      margin-top: 10px;
      background: #fff;
      color: #222;
      border-color: #d4d4d4;
    }
    .error {
      margin-top: 14px;
      padding: 10px 12px;
      border-radius: 8px;
      background: #fef2f2;
      color: #b91c1c;
      font-size: 13px;
      display: none;
    }
    .status {
      margin-top: 12px;
      font-size: 13px;
      text-align: center;
    }
  </style>
</head>
<body>
  <div class="card">
    <div class="pill">Integração MCP • Painel do Estudante</div>
    <h1>Autorizar acesso à sua conta</h1>
    <p class="muted">
      O cliente <strong>${safeClient}</strong> solicitou acesso ao seu Painel do Estudante.
      Entre com a mesma conta Google que você usa no painel para liberar a conexão.
    </p>

    <div id="signedOutView">
      <button id="googleLoginBtn" class="btn btn-primary" type="button">
        Continuar com Google
      </button>
    </div>

    <div id="signedInView" style="display:none;">
      <p id="userEmailText" style="font-weight:600; margin-bottom:14px;"></p>
      <button id="approveBtn" class="btn btn-primary" type="button">
        Autorizar com esta conta
      </button>
      <button id="switchAccountBtn" class="btn btn-secondary" type="button">
        Usar outra conta Google
      </button>
    </div>

    <div id="statusText" class="status muted"></div>
    <div id="errorBox" class="error"></div>
  </div>

  <script src="https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js"></script>
  <script src="https://www.gstatic.com/firebasejs/10.14.1/firebase-auth-compat.js"></script>
  <script>
    const firebaseConfig = ${firebaseConfigJson};
    const oauthParams = ${oauthPayloadJson};

    firebase.initializeApp(firebaseConfig);
    const auth = firebase.auth();
    const provider = new firebase.auth.GoogleAuthProvider();

    const googleLoginBtn = document.getElementById('googleLoginBtn');
    const approveBtn = document.getElementById('approveBtn');
    const switchAccountBtn = document.getElementById('switchAccountBtn');
    const signedOutView = document.getElementById('signedOutView');
    const signedInView = document.getElementById('signedInView');
    const userEmailText = document.getElementById('userEmailText');
    const statusText = document.getElementById('statusText');
    const errorBox = document.getElementById('errorBox');

    function showError(msg) {
      errorBox.textContent = msg;
      errorBox.style.display = 'block';
      statusText.textContent = '';
    }

    function clearError() {
      errorBox.style.display = 'none';
      errorBox.textContent = '';
    }

    async function authorizeWithUser(user) {
      clearError();
      statusText.textContent = 'Validando conta e gerando autorização...';
      googleLoginBtn.disabled = true;
      approveBtn.disabled = true;

      try {
        const idToken = await user.getIdToken(true);
        const res = await fetch('/api/oauth?action=authorize', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            idToken,
            ...oauthParams
          })
        });
        const data = await res.json();
        if (!res.ok || !data.redirectTo) {
          throw new Error(data.message || data.error_description || 'Falha ao autorizar acesso.');
        }
        statusText.textContent = 'Autorizado! Redirecionando de volta...';
        window.location.href = data.redirectTo;
      } catch (err) {
        googleLoginBtn.disabled = false;
        approveBtn.disabled = false;
        showError(err && err.message ? err.message : 'Erro inesperado na autorização.');
      }
    }

    googleLoginBtn.addEventListener('click', async () => {
      clearError();
      statusText.textContent = 'Abrindo login Google...';
      try {
        provider.setCustomParameters({ prompt: 'select_account' });
        const result = await auth.signInWithPopup(provider);
        if (result && result.user) {
          await authorizeWithUser(result.user);
        }
      } catch (err) {
        if (err && (err.code === 'auth/popup-blocked' || err.code === 'auth/operation-not-supported-in-this-environment')) {
          await auth.signInWithRedirect(provider);
          return;
        }
        showError(err && err.message ? err.message : 'Não foi possível autenticar com o Google.');
      }
    });

    switchAccountBtn.addEventListener('click', async () => {
      await auth.signOut();
      signedInView.style.display = 'none';
      signedOutView.style.display = 'block';
      googleLoginBtn.click();
    });

    approveBtn.addEventListener('click', async () => {
      if (auth.currentUser) {
        await authorizeWithUser(auth.currentUser);
      }
    });

    auth.getRedirectResult().then((result) => {
      if (result && result.user) {
        authorizeWithUser(result.user);
      }
    }).catch((err) => {
      if (err && err.message) showError(err.message);
    });

    auth.onAuthStateChanged((user) => {
      if (user) {
        signedOutView.style.display = 'none';
        signedInView.style.display = 'block';
        userEmailText.textContent = 'Conectado como: ' + (user.email || user.displayName || user.uid);
      } else {
        signedOutView.style.display = 'block';
        signedInView.style.display = 'none';
      }
    });
  </script>
</body>
</html>`;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const origin = getRequestOrigin(req);
  const action = String(req.query.action || '');

  // 1. Protected Resource Metadata (RFC 9728)
  if (action === 'protected-resource' && req.method === 'GET') {
    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).json({
      resource: `${origin}/api/mcp`,
      authorization_servers: [origin],
      bearer_methods_supported: ['header'],
      scopes_supported: ['mcp:tools'],
    });
  }

  // 2. Authorization Server Metadata (RFC 8414)
  if (action === 'authorization-server' && req.method === 'GET') {
    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).json({
      issuer: origin,
      authorization_endpoint: `${origin}/api/oauth?action=authorize`,
      token_endpoint: `${origin}/api/oauth?action=token`,
      registration_endpoint: `${origin}/api/oauth?action=register`,
      response_types_supported: ['code'],
      grant_types_supported: ['authorization_code', 'refresh_token'],
      token_endpoint_auth_methods_supported: ['none', 'client_secret_post'],
      code_challenge_methods_supported: ['S256'],
      scopes_supported: ['mcp:tools'],
    });
  }

  // 3. Dynamic Client Registration (RFC 7591)
  if (action === 'register' && req.method === 'POST') {
    const body = parseBody(req) as any;
    const redirectUris: string[] = Array.isArray(body.redirect_uris) ? body.redirect_uris : [];
    if (redirectUris.length === 0 || !redirectUris.every((u) => isValidRedirectUri(String(u)))) {
      return res.status(400).json({
        error: 'invalid_redirect_uri',
        error_description: 'redirect_uris deve conter URLs HTTPS ou localhost válidas.',
      });
    }

    const clientId = `mcp-${randomBytes(8).toString('hex')}`;
    return res.status(201).json({
      client_id: clientId,
      client_id_issued_at: Math.floor(Date.now() / 1000),
      client_secret_expires_at: 0,
      client_name: typeof body.client_name === 'string' ? body.client_name : 'MCP Client',
      redirect_uris: redirectUris,
      grant_types: ['authorization_code', 'refresh_token'],
      response_types: ['code'],
      token_endpoint_auth_method: 'none',
    });
  }

  // 4. Authorization Endpoint (GET -> HTML login, POST -> issue code)
  if (action === 'authorize') {
    if (req.method === 'GET') {
      const clientId = String(req.query.client_id || '');
      const redirectUri = String(req.query.redirect_uri || '');
      const responseType = String(req.query.response_type || 'code');
      const state = String(req.query.state || '');
      const codeChallenge = String(req.query.code_challenge || '');
      const codeChallengeMethod = String(req.query.code_challenge_method || 'S256');
      const scope = String(req.query.scope || 'mcp:tools');

      if (!redirectUri || !isValidRedirectUri(redirectUri)) {
        return res.status(400).send('redirect_uri inválido ou ausente.');
      }
      if (responseType !== 'code') {
        return res.status(400).send('response_type não suportado (esperado "code").');
      }

      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      return res.status(200).send(
        renderAuthorizeHtml({
          origin,
          clientId,
          redirectUri,
          state,
          codeChallenge,
          codeChallengeMethod,
          scope,
        })
      );
    }

    if (req.method === 'POST') {
      const body = parseBody(req);
      const idToken = body.idToken || '';
      const redirectUri = body.redirect_uri || '';
      const clientId = body.client_id || '';
      const state = body.state || '';
      const codeChallenge = body.code_challenge || '';
      const codeChallengeMethod = body.code_challenge_method || 'S256';
      const scope = body.scope || 'mcp:tools';

      if (!redirectUri || !isValidRedirectUri(redirectUri)) {
        return res.status(400).json({ error: 'invalid_request', message: 'redirect_uri inválido.' });
      }

      const verifiedUser = await verifyFirebaseIdToken(idToken);
      if (!verifiedUser) {
        return res.status(401).json({
          error: 'invalid_token',
          message: 'Sessão Google inválida ou expirada. Faça login novamente.',
        });
      }

      if (!isEmailAllowedForMcp(verifiedUser.email)) {
        return res.status(403).json({
          error: 'access_denied',
          message: `A conta ${verifiedUser.email} não está autorizada a acessar este Painel do Estudante.`,
        });
      }

      const now = Math.floor(Date.now() / 1000);
      const code = signOAuthPayload({
        sub: verifiedUser.uid,
        email: verifiedUser.email,
        type: 'code',
        iat: now,
        exp: now + AUTH_CODE_TTL_SECONDS,
        client_id: clientId,
        redirect_uri: redirectUri,
        code_challenge: codeChallenge,
        code_challenge_method: codeChallengeMethod,
        scope,
      });

      const targetUrl = new URL(redirectUri);
      targetUrl.searchParams.set('code', code);
      if (state) targetUrl.searchParams.set('state', state);

      return res.status(200).json({ redirectTo: targetUrl.toString() });
    }
  }

  // 5. Token Endpoint (authorization_code & refresh_token)
  if (action === 'token' && req.method === 'POST') {
    const body = parseBody(req);
    const grantType = body.grant_type || '';
    res.setHeader('Cache-Control', 'no-store');

    if (grantType === 'authorization_code') {
      const codePayload = verifyOAuthPayload(body.code || '', 'code');
      if (!codePayload) {
        return res.status(400).json({
          error: 'invalid_grant',
          error_description: 'Código de autorização inválido ou expirado.',
        });
      }

      if (body.redirect_uri && codePayload.redirect_uri && body.redirect_uri !== codePayload.redirect_uri) {
        return res.status(400).json({
          error: 'invalid_grant',
          error_description: 'redirect_uri não corresponde ao código emitido.',
        });
      }

      if (body.client_id && codePayload.client_id && body.client_id !== codePayload.client_id) {
        return res.status(400).json({
          error: 'invalid_client',
          error_description: 'client_id não corresponde ao código emitido.',
        });
      }

      if (codePayload.code_challenge) {
        if (codePayload.code_challenge_method && codePayload.code_challenge_method !== 'S256') {
          return res.status(400).json({
            error: 'invalid_request',
            error_description: 'Apenas code_challenge_method=S256 é suportado.',
          });
        }
        if (!verifyPkceS256(body.code_verifier || '', codePayload.code_challenge)) {
          return res.status(400).json({
            error: 'invalid_grant',
            error_description: 'Falha na validação PKCE (code_verifier inválido).',
          });
        }
      }

      if (!isEmailAllowedForMcp(codePayload.email)) {
        return res.status(403).json({
          error: 'access_denied',
          error_description: 'Conta não autorizada.',
        });
      }

      const now = Math.floor(Date.now() / 1000);
      const accessToken = signOAuthPayload({
        sub: codePayload.sub,
        email: codePayload.email,
        type: 'access',
        iat: now,
        exp: now + ACCESS_TOKEN_TTL_SECONDS,
        scope: codePayload.scope || 'mcp:tools',
      });
      const refreshToken = signOAuthPayload({
        sub: codePayload.sub,
        email: codePayload.email,
        type: 'refresh',
        iat: now,
        exp: now + REFRESH_TOKEN_TTL_SECONDS,
        scope: codePayload.scope || 'mcp:tools',
      });

      return res.status(200).json({
        access_token: accessToken,
        token_type: 'Bearer',
        expires_in: ACCESS_TOKEN_TTL_SECONDS,
        refresh_token: refreshToken,
        scope: codePayload.scope || 'mcp:tools',
      });
    }

    if (grantType === 'refresh_token') {
      const refreshPayload = verifyOAuthPayload(body.refresh_token || '', 'refresh');
      if (!refreshPayload) {
        return res.status(400).json({
          error: 'invalid_grant',
          error_description: 'refresh_token inválido ou expirado.',
        });
      }

      if (!isEmailAllowedForMcp(refreshPayload.email)) {
        return res.status(403).json({
          error: 'access_denied',
          error_description: 'Conta não autorizada.',
        });
      }

      const now = Math.floor(Date.now() / 1000);
      const accessToken = signOAuthPayload({
        sub: refreshPayload.sub,
        email: refreshPayload.email,
        type: 'access',
        iat: now,
        exp: now + ACCESS_TOKEN_TTL_SECONDS,
        scope: refreshPayload.scope || 'mcp:tools',
      });
      const newRefreshToken = signOAuthPayload({
        sub: refreshPayload.sub,
        email: refreshPayload.email,
        type: 'refresh',
        iat: now,
        exp: now + REFRESH_TOKEN_TTL_SECONDS,
        scope: refreshPayload.scope || 'mcp:tools',
      });

      return res.status(200).json({
        access_token: accessToken,
        token_type: 'Bearer',
        expires_in: ACCESS_TOKEN_TTL_SECONDS,
        refresh_token: newRefreshToken,
        scope: refreshPayload.scope || 'mcp:tools',
      });
    }

    return res.status(400).json({
      error: 'unsupported_grant_type',
      error_description: 'grant_type suportados: authorization_code, refresh_token.',
    });
  }

  return res.status(404).json({ error: 'Endpoint OAuth não encontrado.' });
}
