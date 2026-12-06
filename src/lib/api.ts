/**
 * src/lib/api.ts
 * --------------
 * Shared fetch helpers backed by an HttpOnly session cookie (`tradelab_session`).
 * Automatically exchanges / refreshes the Firebase ID token via POST /api/auth/session
 * when needed so raw tokens are not sent on every API request.
 */

import { auth } from '../firebase';

let sessionRefreshPromise: Promise<boolean> | null = null;

export async function establishSessionCookie(forceRefresh = false): Promise<boolean> {
  const user = auth?.currentUser;
  if (!user) return false;

  if (!sessionRefreshPromise) {
    sessionRefreshPromise = (async () => {
      try {
        const idToken = await user.getIdToken(forceRefresh);
        const res = await fetch('/api/auth/session', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ idToken }),
        });
        return res.ok;
      } catch {
        return false;
      } finally {
        sessionRefreshPromise = null;
      }
    })();
  }

  return sessionRefreshPromise;
}

export async function clearSessionCookie(): Promise<void> {
  try {
    await fetch('/api/auth/logout', {
      method: 'POST',
      credentials: 'include',
    });
  } catch {
    // Ignore network errors during sign-out
  }
}

export async function apiFetch(input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(input, {
    ...init,
    credentials: 'include',
    headers,
  });

  if (res.status === 401 && auth?.currentUser) {
    const refreshed = await establishSessionCookie(true);
    if (refreshed) {
      return fetch(input, {
        ...init,
        credentials: 'include',
        headers,
      });
    }
  }

  return res;
}
