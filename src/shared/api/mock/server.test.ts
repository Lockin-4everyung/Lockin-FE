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
