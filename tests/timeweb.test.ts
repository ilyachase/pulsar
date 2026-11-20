import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import {
  currentUserHeader,
  fetchTimewebAccounts,
  markTimewebMessageRead,
  parseTimewebSession,
  rememberTimewebSession,
  TIMEWEB_LOGIN_URL,
  timewebSessionItem,
  toMessages,
} from '../lib/providers/timeweb';
import type { Account } from '../lib/providers/types';

const CSRF = 'a3150c71-2bca-4226-aa7b-6c9ee591603d';
const MAIN = { email: 'support@uchim.io', mailboxId: 46794 };

const folders = (mailboxId: number, inboxId: number, unread: number) => [
  { id: inboxId + 2, mailboxId, inboxName: 'Archive', newMessageCount: 0 },
  { id: inboxId, mailboxId, inboxName: 'INBOX', newMessageCount: unread },
];
const msg = (id: number, seen = false) => ({
  id,
  from: [{ name: 'Анна', email: 'anna@example.com' }],
  subject: `Тема ${id}`,
  content: 'Добрый  день,\nвопрос',
  seen,
  deliveryDt: '2026-09-11 13:30:32',
});

/** A Timeweb API: the main mailbox 46794 and the linked sales@ (56514) */
function server(options: { signedOut?: boolean; markStatus?: number; noChange?: boolean } = {}) {
  const unread = new Map([
    [425225, [msg(1), msg(2)]],
    [509940, [msg(7)]],
  ]);
  return vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    if (options.signedOut) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    const url = new URL(String(input));
    const as = new Headers(init?.headers).get('X-Current-User');
    const sales = as === 'sales@uchim.io';
    if (url.pathname === '/directory')
      return Response.json(sales ? folders(56514, 509940, 1) : folders(46794, 425225, 2));
    if (url.pathname === '/linked-mailbox')
      return Response.json([
        { mailbox: 'sales', domain: 'uchim.io', isActive: true, settings: { mailboxId: 56514 } },
        { mailbox: 'old', domain: 'uchim.io', isActive: false, settings: { mailboxId: 1 } },
      ]);
    if (url.pathname === '/messages') {
      const list = unread.get(Number(url.searchParams.get('directoryIds'))) ?? [];
      return Response.json(list);
    }
    if (url.pathname === '/message/mark' && init?.method === 'PATCH') {
      if (options.markStatus) return new Response('{}', { status: options.markStatus });
      const { filter } = JSON.parse(String(init.body));
      if (!options.noChange) {
        const dir = filter.directoryIds[0];
        unread.set(
          dir,
          (unread.get(dir) ?? []).filter((m) => !filter.messageIds.includes(m.id)),
        );
      }
      return Response.json([]);
    }
    return new Response('no', { status: 404 });
  });
}

const patches = (fetchFn: ReturnType<typeof server>) =>
  fetchFn.mock.calls.filter(([, init]) => init?.method === 'PATCH');

beforeEach(() => fakeBrowser.reset());

describe('toMessages', () => {
  it('keeps unread messages, reads UTC dates and links each message to its mailbox', () => {
    expect(toMessages([msg(5), msg(6, true)], 56514)).toEqual([
      {
        id: '5',
        from: 'Анна',
        fromEmail: 'anna@example.com',
        subject: 'Тема 5',
        snippet: 'Добрый день, вопрос',
        date: Date.UTC(2026, 8, 11, 13, 30, 32),
        url: 'https://mail.timeweb.com/mailbox/directory/inbox/message/5?seacid=56514',
      },
    ]);
  });
  it('falls back to the sender address and "(без темы)"', () => {
    const [m] = toMessages([{ id: 3, seen: false, from: [{ email: 'x@y.ru' }] }], 1);
    expect(m).toMatchObject({ from: 'x@y.ru', subject: '(без темы)', snippet: '', date: 0 });
  });
});

describe('currentUserHeader', () => {
  it('sends the domain in ASCII, as the web client does', () => {
    expect(currentUserHeader('hello@домшеф.рф')).toBe('hello@xn--d1acuh6aw.xn--p1ai');
    expect(currentUserHeader('sales@uchim.io')).toBe('sales@uchim.io');
  });
});

describe('parseTimewebSession', () => {
  it('accepts only an address, a mailbox id and a UUID token', () => {
    expect(parseTimewebSession({ ...MAIN, csrf: CSRF })).toEqual({ ...MAIN, csrf: CSRF });
    expect(parseTimewebSession({ ...MAIN, csrf: 'nope' })).toBeNull();
    expect(parseTimewebSession({ ...MAIN, mailboxId: '46794', csrf: CSRF })).toBeNull();
    expect(parseTimewebSession(null)).toBeNull();
  });
});

describe('fetchTimewebAccounts', () => {
  it('shows a sign-in prompt when the session is gone', async () => {
    const [a] = await fetchTimewebAccounts(server({ signedOut: true }));
    expect(a).toMatchObject({
      id: 'timeweb:signed-out',
      status: 'signed-out',
      inboxUrl: TIMEWEB_LOGIN_URL,
    });
  });

  it('lists the main mailbox and the active linked ones', async () => {
    await rememberTimewebSession({ ...MAIN, csrf: CSRF });
    const accounts = await fetchTimewebAccounts(server());
    expect(accounts.map((a) => [a.id, a.email, a.unreadCount, a.inboxUrl])).toEqual([
      [
        'timeweb:support@uchim.io',
        'support@uchim.io',
        2,
        'https://mail.timeweb.com/mailbox/directory/inbox?seacid=46794',
      ],
      [
        'timeweb:sales@uchim.io',
        'sales@uchim.io',
        1,
        'https://mail.timeweb.com/mailbox/directory/inbox?seacid=56514',
      ],
    ]);
    expect(accounts[1]?.messages.map((m) => m.id)).toEqual(['7']);
  });

  it('names the main mailbox only after its own page reported it', async () => {
    await rememberTimewebSession({ email: 'other@uchim.io', mailboxId: 999, csrf: CSRF });
    const [main] = await fetchTimewebAccounts(server());
    expect(main).toMatchObject({ id: 'timeweb:46794', email: 'Timeweb Mail', status: 'ok' });
  });
});

describe('markTimewebMessageRead', () => {
  const account = async (index: number): Promise<Account> => {
    await rememberTimewebSession({ ...MAIN, csrf: CSRF });
    return (await fetchTimewebAccounts(server()))[index] as Account;
  };

  it('marks a linked mailbox message with the token and that mailbox header', async () => {
    const sales = await account(1);
    const fetchFn = server();
    expect(await markTimewebMessageRead(sales, sales.messages[0]!, fetchFn)).toBe(true);
    const [[, init]] = patches(fetchFn) as [[unknown, RequestInit]];
    const headers = new Headers(init.headers);
    expect(headers.get('X-Csrf')).toBe(CSRF);
    expect(headers.get('X-Current-User')).toBe('sales@uchim.io');
    expect(JSON.parse(String(init.body))).toMatchObject({
      filter: { messageIds: [7], directoryIds: [509940] },
      flags: ['seen'],
      action: 'add',
    });
  });

  it('never sends a change without a token from the same signed-in mailbox', async () => {
    const main = await account(0);
    await timewebSessionItem.setValue(null);
    const fetchFn = server();
    expect(await markTimewebMessageRead(main, main.messages[0]!, fetchFn)).toBe(false);
    await rememberTimewebSession({ email: 'support@uchim.io', mailboxId: 1, csrf: CSRF });
    expect(await markTimewebMessageRead(main, main.messages[0]!, fetchFn)).toBe(false);
    expect(patches(fetchFn)).toHaveLength(0);
  });

  it('counts a message already read elsewhere as done', async () => {
    const main = await account(0);
    const gone = {
      ...main.messages[0]!,
      id: '3',
      url: main.messages[0]!.url.replace('/1?', '/3?'),
    };
    const fetchFn = server();
    expect(await markTimewebMessageRead(main, gone, fetchFn)).toBe(true);
    expect(patches(fetchFn)).toHaveLength(0);
  });

  it('forgets a token the service rejected', async () => {
    const main = await account(0);
    expect(await markTimewebMessageRead(main, main.messages[0]!, server({ markStatus: 401 }))).toBe(
      false,
    );
    expect(await timewebSessionItem.getValue()).toBeNull();
  });

  it('fails when the message stays unread', async () => {
    vi.useFakeTimers();
    try {
      const main = await account(0);
      const done = markTimewebMessageRead(main, main.messages[0]!, server({ noChange: true }));
      await vi.runAllTimersAsync();
      expect(await done).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });
});
