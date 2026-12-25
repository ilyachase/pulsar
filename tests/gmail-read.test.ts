import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { markGmailMessageRead } from '../lib/providers/gmail-read';

const feed = readFileSync(new URL('./fixtures/gmail-feed.xml', import.meta.url), 'utf8');
const readFeed = feed.replace(/<entry>[\s\S]*?<\/entry>/, '');
const url = 'https://mail.google.com/mail/u/1/#inbox/19a1b2c3d4e5f607';
const accountId = 'gmail:test.user@gmail.com';

function server(
  options: {
    before?: string;
    after?: string;
    html?: string;
    status?: number;
    response?: string;
    responses?: string[];
    cookie?: string | null;
    refreshCookie?: string | null;
    refreshStatus?: number;
    delayChecks?: number;
  } = {},
) {
  let posted = false;
  let postIndex = 0;
  let checks = 0;
  let currentCookie: string | null =
    options.cookie === undefined ? 'test-csrf-token' : options.cookie;
  const fetchFn = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const href = String(input);
    if (init?.method === 'POST') {
      const body = options.responses
        ? (options.responses[postIndex] ?? options.responses.at(-1) ?? 'action accepted')
        : (options.response ?? 'action accepted');
      postIndex++;
      posted = true;
      return new Response(body, { status: options.status ?? 200 });
    }
    if (href.endsWith('feed/atom')) {
      const body =
        !posted || checks++ < (options.delayChecks ?? 0)
          ? (options.before ?? feed)
          : (options.after ?? readFeed);
      return new Response(body);
    }
    if (href.includes('view=up')) {
      const status = options.refreshStatus ?? 200;
      if (status >= 200 && status < 300 && options.refreshCookie !== undefined) {
        currentCookie = options.refreshCookie;
      }
      return new Response('', { status });
    }
    return new Response(options.html ?? "var ID_KEY = 'test-account-key';");
  });
  const getCookie = vi.fn(async () => (currentCookie === null ? null : { value: currentCookie }));
  const wait = vi.fn(async () => {});
  return { fetchFn, getCookie, wait };
}

describe('markGmailMessageRead', () => {
  it('explicitly marks only the selected thread in its account and verifies the feed', async () => {
    const deps = server({ delayChecks: 1 });
    expect(await markGmailMessageRead(url, accountId, deps)).toBe(true);
    expect(deps.getCookie).toHaveBeenCalledWith('https://mail.google.com/mail/u/1/');
    const [href, init] = deps.fetchFn.mock.calls.find(([, init]) => init?.method === 'POST')!;
    const actionUrl = new URL(String(href));
    expect(actionUrl.pathname).toBe('/mail/u/1/s/');
    expect(actionUrl.searchParams.get('at')).toBe('test-csrf-token');
    const payload = JSON.parse(String((init?.body as FormData).get('s_jr')));
    expect(payload[1][0][3]).toEqual([
      null,
      3,
      '19a1b2c3d4e5f607',
      '19a1b2c3d4e5f607',
      'l:all',
      [],
      [],
      [],
    ]);
    expect(deps.wait).toHaveBeenCalledTimes(1);
    expect(init?.credentials).toBe('include');
  });

  it('never mutates an account whose slot now belongs to someone else', async () => {
    const deps = server();
    expect(await markGmailMessageRead(url, 'gmail:other@gmail.com', deps)).toBe(false);
    expect(deps.fetchFn).toHaveBeenCalledTimes(1);
    expect(deps.getCookie).not.toHaveBeenCalled();
  });

  it.each(['https://evil.test/mail/u/1/#inbox/abcdef', 'https://mail.google.com/mail/u/1/#inbox'])(
    'rejects a non-message URL before requesting credentials: %s',
    async (href) => {
      const deps = server();
      expect(await markGmailMessageRead(href, accountId, deps)).toBe(false);
      expect(deps.fetchFn).not.toHaveBeenCalled();
    },
  );

  it.each([{ cookie: null }, { html: '<html>Sign in</html>' }])(
    'does not send an action without account credentials: %j',
    async (options) => {
      const deps = server(options);
      expect(await markGmailMessageRead(url, accountId, deps)).toBe(false);
      expect(deps.fetchFn.mock.calls.some(([, init]) => init?.method === 'POST')).toBe(false);
    },
  );

  it('treats a message already read elsewhere as read without sending an action', async () => {
    // The feed lists every unread message, and the selected one is not among them
    const deps = server({ before: readFeed.replace('<fullcount>27<', '<fullcount>1<') });
    expect(await markGmailMessageRead(url, accountId, deps)).toBe(true);
    expect(deps.fetchFn).toHaveBeenCalledTimes(1);
    expect(deps.getCookie).not.toHaveBeenCalled();
  });

  it('does not claim a read when a truncated feed may have pushed the message out', async () => {
    // 27 unread but only some listed: absence proves nothing
    const deps = server({ before: readFeed });
    expect(await markGmailMessageRead(url, accountId, deps)).toBe(false);
    expect(deps.fetchFn.mock.calls.some(([, init]) => init?.method === 'POST')).toBe(false);
  });

  it('does not report a rejected action as read', async () => {
    expect(await markGmailMessageRead(url, accountId, server({ status: 403 }))).toBe(false);
  });

  it('asks to confirm the sign-in of that account slot when Google wants the password again', async () => {
    const deps = server({ response: '<scr "https://evil.test/mail/u/9/spreauth"' });
    expect(await markGmailMessageRead(url, accountId, deps)).toEqual({
      signInUrl: 'https://mail.google.com/mail/u/1/spreauth',
    });
    // No point verifying the feed: the action was not accepted
    expect(deps.wait).not.toHaveBeenCalled();
  });

  it('does not accept HTTP 200 if the message remains unread', async () => {
    const deps = server({ after: feed });
    expect(await markGmailMessageRead(url, accountId, deps)).toBe(false);
    expect(deps.wait).toHaveBeenCalledTimes(5);
  });

  it('does not mistake a sign-in page or account change during verification for success', async () => {
    for (const after of [
      '<html>Sign in</html>',
      readFeed.replaceAll('test.user@gmail.com', 'other@gmail.com'),
    ]) {
      expect(await markGmailMessageRead(url, accountId, server({ after }))).toBe(false);
    }
  });

  it('initializes GMAIL_AT via view=up when the session cookie is missing', async () => {
    const deps = server({ cookie: null, refreshCookie: 'fresh-csrf-token' });
    expect(await markGmailMessageRead(url, accountId, deps)).toBe(true);
    expect(deps.fetchFn).toHaveBeenCalledWith(
      'https://mail.google.com/mail/u/1/?ui=2&ik=test-account-key&view=up',
      expect.objectContaining({ credentials: 'include', cache: 'no-store' }),
    );
    expect(deps.getCookie).toHaveBeenCalledTimes(2);
    const [href] = deps.fetchFn.mock.calls.find(([, init]) => init?.method === 'POST')!;
    expect(new URL(String(href)).searchParams.get('at')).toBe('fresh-csrf-token');
  });

  it('does not send an action when GMAIL_AT is missing and view=up fails', async () => {
    const deps = server({ cookie: null, refreshCookie: 'fresh-csrf-token', refreshStatus: 403 });
    expect(await markGmailMessageRead(url, accountId, deps)).toBe(false);
    expect(deps.fetchFn.mock.calls.some(([, init]) => init?.method === 'POST')).toBe(false);
  });

  it('refreshes a stale GMAIL_AT cookie once on Invalid action token and retries', async () => {
    const deps = server({
      cookie: 'stale-csrf-token',
      refreshCookie: 'fresh-csrf-token',
      responses: [')]}\'\n134&[null,[[null,[null,"Invalid action token",10]]]]', 'action accepted'],
    });
    expect(await markGmailMessageRead(url, accountId, deps)).toBe(true);
    const posts = deps.fetchFn.mock.calls.filter(([, init]) => init?.method === 'POST');
    expect(posts).toHaveLength(2);
    expect(new URL(String(posts[0]?.[0])).searchParams.get('at')).toBe('stale-csrf-token');
    expect(new URL(String(posts[1]?.[0])).searchParams.get('at')).toBe('fresh-csrf-token');
  });

  it('returns false immediately when refreshing on Invalid action token does not change the cookie', async () => {
    const deps = server({
      cookie: 'stale-csrf-token',
      refreshCookie: 'stale-csrf-token',
      response: 'Invalid action token',
    });
    expect(await markGmailMessageRead(url, accountId, deps)).toBe(false);
    expect(deps.fetchFn.mock.calls.filter(([, init]) => init?.method === 'POST')).toHaveLength(1);
    expect(deps.wait).not.toHaveBeenCalled();
  });

  it('returns false immediately when the retried POST still returns Invalid action token', async () => {
    const deps = server({
      cookie: 'stale-csrf-token',
      refreshCookie: 'fresh-csrf-token',
      responses: ['Invalid action token', 'Invalid action token'],
    });
    expect(await markGmailMessageRead(url, accountId, deps)).toBe(false);
    expect(deps.fetchFn.mock.calls.filter(([, init]) => init?.method === 'POST')).toHaveLength(2);
    expect(deps.wait).not.toHaveBeenCalled();
  });

  it('returns signInUrl when the retried POST after token refresh asks for spreauth', async () => {
    const deps = server({
      cookie: 'stale-csrf-token',
      refreshCookie: 'fresh-csrf-token',
      responses: ['Invalid action token', '<scr "https://evil.test/mail/u/9/spreauth"'],
    });
    expect(await markGmailMessageRead(url, accountId, deps)).toEqual({
      signInUrl: 'https://mail.google.com/mail/u/1/spreauth',
    });
    expect(deps.wait).not.toHaveBeenCalled();
  });

  it('does not propagate request errors that could contain a token', async () => {
    const deps = server();
    deps.fetchFn.mockRejectedValue(new Error('https://mail.google.com/?at=secret'));
    expect(await markGmailMessageRead(url, accountId, deps)).toBe(false);
  });
});
