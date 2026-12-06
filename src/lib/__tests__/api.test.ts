import { describe, it, expect, vi, afterEach } from 'vitest';

vi.mock('../../firebase', () => ({
  auth: { currentUser: null },
}));

import { apiFetch } from '../api';

describe('apiFetch', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('sends credentials include and JSON content-type when body is provided', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response('{}', { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    await apiFetch('/api/users/u1', {
      method: 'POST',
      body: JSON.stringify({ name: 'Pranav' }),
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [, init] = fetchMock.mock.calls[0];
    expect(init.credentials).toBe('include');
    expect((init.headers as Headers).get('Content-Type')).toBe('application/json');
    expect((init.headers as Headers).get('Authorization')).toBeNull();
  });
});
