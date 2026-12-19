type MockRequest = typeof import('./server').mockRequest;

let request: MockRequest;

beforeEach(() => {
  jest.resetModules();
  ({ mockRequest: request } = jest.requireActual<typeof import('./server')>('./server'));
});

test('a pending invite becomes an accessible upcoming commitment after acceptance', async () => {
  const path = '/invitations/by-token/toeic';
  const preview = await request(path, { method: 'GET' }).json();
  expect(preview.policy.respondBefore).toBe(preview.startsAt);
  const options = { method: 'POST', body: JSON.stringify({ action: 'accept' }), headers: { 'Idempotency-Key': 'accept' } };
  const result = await request(path + '/respond', options).json();
  expect(result.response).toBe('accepted');
  expect(await request(path + '/respond', options).json()).toEqual(result);
  expect((await request('/schedule?scope=upcoming').json()).items).toEqual(expect.arrayContaining([
    expect.objectContaining({ id: result.commitmentId, myRole: 'invitee' }),
  ]));
  expect(request('/commitments/' + result.commitmentId, { method: 'GET' }).status).toBe(200);
  expect((await request('/me/invitations').json()).items).toEqual([]);
});

test('declining or opening an unknown token leaves the invitation unavailable', async () => {
  const path = '/invitations/by-token/toeic';
  const result = await request(path + '/respond', { method: 'POST', body: JSON.stringify({ action: 'decline' }) }).json();
  expect(result.response).toBe('declined');
  expect(request('/commitments/' + result.commitmentId, { method: 'GET' }).status).toBe(404);
  for (const url of [path, '/invitations/by-token/unknown']) {
    const response = request(url, { method: 'GET' });
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ code: 'INVITE_UNAVAILABLE' });
  }
});

test('history applies search and filters before cursor pagination', async () => {
  const history = '/schedule?scope=history';
  const first = await request(history + '&limit=1').json();
  expect(first.nextCursor).toBe(first.items[0].id);
  const second = await request(history + '&limit=1&cursor=' + first.nextCursor).json();
  expect(second.items[0].id).not.toBe(first.nextCursor);
  const results = await request(history + '&filter=completed&q=' + encodeURIComponent('giải tích')).json();
  expect(results.items).toHaveLength(1);
  expect(results.items[0].outcomeState).toBe('completed');
});

test('an accepted invitee can withdraw from a moved session before it starts', async () => {
  const items: { id: string; purpose: string; myRole: string }[] = (await request('/schedule?scope=upcoming').json()).items;
  const moved = items.find(i => i.purpose === 'Làm bài tập lớn Mạng máy tính')!;
  const unchanged = items.find(i => i.myRole === 'invitee' && i.id !== moved.id);
  const post = (id: string) => request('/commitments/' + id + '/withdraw', { method: 'POST', headers: { 'Idempotency-Key': 'w' + id } });
  if (unchanged) expect(post(unchanged.id).status).toBe(409);
  expect(await post(moved.id).json()).toMatchObject({ commitmentId: moved.id, response: 'declined' });
  expect(request('/commitments/' + moved.id, { method: 'GET' }).status).toBe(404);
  expect((await request('/schedule?scope=upcoming').json()).items.map((i: { id: string }) => i.id)).not.toContain(moved.id);
});
test('the mock signs in with a six-digit code and saves the display name', async () => {
  const post = (path: string, body: unknown) =>
    request(path, { method: 'POST', body: JSON.stringify(body) });
  expect(post('/auth/otp/request', { email: 'a@b.co' }).status).toBe(200);
  const wrong = post('/auth/otp/verify', { email: 'a@b.co', code: '000000' });
  expect(wrong.status).toBe(400);
  expect(await wrong.json()).toEqual({ code: 'INVALID_OTP' });
  const tokens = await post('/auth/otp/verify', { email: ' New@Mail.com ', code: '123456' }).json();
  expect(tokens).toMatchObject({ accessToken: 'demo', user: { email: 'new@mail.com' } });
  expect(request('/me', { method: 'PATCH', body: JSON.stringify({ displayName: '  ' }) }).status).toBe(400);
  const named = await request('/me', { method: 'PATCH', body: JSON.stringify({ displayName: ' Thu Hà ' }) }).json();
  expect(named.displayName).toBe('Thu Hà');
  expect(await request('/me', { method: 'GET' }).json()).toMatchObject({ displayName: 'Thu Hà' });
  const detail = await request('/commitments/1', { method: 'GET' }).json();
  expect(detail.roster[0].displayName).toBe('Thu Hà');
  expect(await post('/auth/logout', {}).json()).toEqual({ loggedOut: true });
});

test('a first-install mock starts without a display name', async () => {
  process.env.EXPO_PUBLIC_MOCK_SIGNED_OUT = '1';
  try {
    jest.resetModules();
    const fresh = jest.requireActual<typeof import('./server')>('./server');
    const tokens = await fresh.mockRequest('/auth/otp/verify', {
      method: 'POST', body: JSON.stringify({ email: 'a@b.co', code: '123456' }),
    }).json();
    expect(tokens.user.displayName).toBeNull();
  } finally {
    delete process.env.EXPO_PUBLIC_MOCK_SIGNED_OUT;
  }
});
