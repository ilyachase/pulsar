import { storage } from 'wxt/utils/storage';
import { i18n } from '../i18n';
import { type Account, failed, MAX_MESSAGES, type Message, signedOut } from './types';

/**
 * Timeweb Mail (mailboxes on domains hosted at Timeweb Cloud): the internal API of its web client
 * (mail.timeweb.com), authorized by the browser session. Verified 2026-11-20 against live mailboxes:
 *  1. API host https://api-mail.timeweb.com, session cookie only (401 without it). GET requests need
 *     no other headers.
 *  2. GET /directory → folders [{id, mailboxId, inboxName: "INBOX", newMessageCount}] of the signed-in
 *     ("main") mailbox. mailboxId is the web client's `seacid`.
 *  3. GET /linked-mailbox → [{mailbox, domain, isActive, settings.mailboxId}]: mailboxes the user
 *     linked to the main one ("Добавить аккаунт"). The main mailbox itself is not listed.
 *  4. Any request about a linked mailbox carries X-Current-User: <mailbox>@<ASCII domain>.
 *  5. GET /messages?directoryIds=<inbox id>&onlyUnseen=true&limit=&offset=0 → [{id, from[0].{name,
 *     email}, subject, content (the first 100 characters), seen, deliveryDt "YYYY-MM-DD HH:MM:SS" UTC}]
 *  6. Open a message: /mailbox/directory/inbox/message/<id>?seacid=<mailboxId>
 *  7. PATCH /message/mark {filter:{messageIds, directoryIds, …}, flags:["seen"], action:"add"} marks
 *     one message. It needs X-Csrf: the token the login response sets, kept by the web client in its
 *     localStorage (user_csrf_token) until the next login. No API call returns it again.
 *     A PATCH without a valid token is answered 401 AND ends the browser session, so Pulsar sends it
 *     only with the token the mail page reported for the same main mailbox (timeweb.content.ts).
 * The address of the main mailbox is not in any API response either; the mail page reports it too.
 */
const API = 'https://api-mail.timeweb.com';
const WEB = 'https://mail.timeweb.com';
export const TIMEWEB_LOGIN_URL = `${WEB}/login`;
/** The web mail of the browser's current session (it sends a signed-out visitor to /login) */
export const TIMEWEB_MAIL_URL = `${WEB}/`;
const INBOX = 'INBOX';
const ID = /^\d{1,15}$/;
/** The web client's CSRF tokens are UUIDs */
const CSRF = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** What the open mail page knows about its signed-in mailbox (see timeweb.content.ts) */
export interface TimewebSession {
  email: string;
  mailboxId: number;
  csrf: string;
}

/** Local, not session storage: the session cookie (and its token) outlive a browser restart */
export const timewebSessionItem = storage.defineItem<TimewebSession | null>(
  'local:timewebSession',
  { fallback: null },
);

export function parseTimewebSession(raw: unknown): TimewebSession | null {
  if (!raw || typeof raw !== 'object') return null;
  const { email, mailboxId, csrf } = raw as Record<string, unknown>;
  if (typeof email !== 'string' || !/^[^@\s]+@[^@\s]+$/.test(email)) return null;
  if (typeof mailboxId !== 'number' || !Number.isInteger(mailboxId) || mailboxId <= 0) return null;
  if (typeof csrf !== 'string' || !CSRF.test(csrf)) return null;
  return { email, mailboxId, csrf };
}

/** The mail page reported its state: a signed-in mailbox, or null after signing out */
export async function rememberTimewebSession(raw: unknown): Promise<void> {
  await timewebSessionItem.setValue(parseTimewebSession(raw));
}

export const inboxUrl = (mailboxId: number) =>
  `${WEB}/mailbox/directory/inbox?${new URLSearchParams({ seacid: String(mailboxId) })}`;
export const messageUrl = (mailboxId: number, id: string) =>
  `${WEB}/mailbox/directory/inbox/message/${id}?${new URLSearchParams({ seacid: String(mailboxId) })}`;

/** The header value the web client sends: the domain in ASCII (Punycode for домшеф.рф) */
export function currentUserHeader(email: string): string {
  const at = email.lastIndexOf('@');
  return `${email.slice(0, at)}@${new URL(`http://${email.slice(at + 1)}`).hostname}`;
}

interface TimewebFolder {
  id?: number;
  mailboxId?: number;
  inboxName?: string;
  newMessageCount?: number;
}
interface TimewebLinked {
  mailbox?: string;
  domain?: string;
  isActive?: boolean;
  settings?: { mailboxId?: number };
}
export interface TimewebMessage {
  id?: number;
  subject?: string;
  content?: string;
  seen?: boolean;
  deliveryDt?: string;
  from?: Array<{ name?: string; email?: string }>;
}

interface Inbox {
  id: number;
  mailboxId: number;
  unread: number;
}

export function parseInbox(json: unknown): Inbox {
  const inbox = (Array.isArray(json) ? (json as TimewebFolder[]) : []).find(
    (f) => f.inboxName === INBOX,
  );
  if (typeof inbox?.id !== 'number' || typeof inbox.mailboxId !== 'number')
    throw new Error(i18n.t('timeweb.noInbox'));
  return { id: inbox.id, mailboxId: inbox.mailboxId, unread: inbox.newMessageCount ?? 0 };
}

/** Linked mailboxes the web client lets the user switch to */
export function parseLinked(json: unknown): { email: string; mailboxId: number }[] {
  if (!Array.isArray(json)) return [];
  return (json as TimewebLinked[]).flatMap((m) =>
    m.isActive !== false && m.mailbox && m.domain && typeof m.settings?.mailboxId === 'number'
      ? [{ email: `${m.mailbox}@${m.domain}`, mailboxId: m.settings.mailboxId }]
      : [],
  );
}

/** "2026-09-11 13:30:32" (UTC) → ms */
const parseDate = (s: string | undefined) => {
  const ms = s ? Date.parse(`${s.replace(' ', 'T')}Z`) : Number.NaN;
  return Number.isNaN(ms) ? 0 : ms;
};

export function toMessages(json: unknown, mailboxId: number): Message[] {
  return (Array.isArray(json) ? (json as TimewebMessage[]) : [])
    .filter((m) => typeof m.id === 'number' && ID.test(String(m.id)) && m.seen === false)
    .slice(0, MAX_MESSAGES)
    .map((m) => {
      const id = String(m.id);
      const from = m.from?.[0];
      return {
        id,
        from: from?.name?.trim() || from?.email || '',
        fromEmail: from?.email ?? '',
        subject: m.subject?.trim() || i18n.t('noSubject'),
        snippet: m.content?.replace(/\s+/g, ' ').trim() ?? '',
        date: parseDate(m.deliveryDt),
        url: messageUrl(mailboxId, id),
      };
    });
}

class SignedOut extends Error {}

/** `as`: the linked mailbox the request is about; omitted for the main one */
async function getJson(path: string, as: string | undefined, fetchFn: typeof fetch) {
  const res = await fetchFn(`${API}${path}`, {
    credentials: 'include',
    cache: 'no-store',
    headers: as ? { 'X-Current-User': currentUserHeader(as) } : {},
  });
  if (res.status === 401) throw new SignedOut();
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

const unseenPath = (inboxId: number) =>
  `/messages?${new URLSearchParams({
    directoryIds: String(inboxId),
    onlyUnseen: 'true',
    limit: String(MAX_MESSAGES),
    offset: '0',
  })}`;

interface Mailbox {
  /** null: the main mailbox, whose address only the mail page knows */
  email: string | null;
  /** For X-Current-User; undefined for the main mailbox */
  as?: string;
}

async function unreadMailbox(box: Mailbox, fetchFn: typeof fetch) {
  const inbox = parseInbox(await getJson('/directory', box.as, fetchFn));
  const messages = toMessages(
    await getJson(unseenPath(inbox.id), box.as, fetchFn),
    inbox.mailboxId,
  );
  const email = box.email ?? i18n.t('timeweb.name');
  const account: Account = {
    id: `timeweb:${box.email ?? inbox.mailboxId}`,
    provider: 'timeweb',
    email,
    status: 'ok',
    unreadCount: Math.max(inbox.unread, messages.length),
    inboxUrl: inboxUrl(inbox.mailboxId),
    messages,
  };
  return { inbox, account };
}

/** The reported address, but only while the page reported this very mailbox */
async function mainEmail(mailboxId: number): Promise<string | null> {
  const session = await timewebSessionItem.getValue();
  return session?.mailboxId === mailboxId ? session.email : null;
}

export async function fetchTimewebAccounts(fetchFn: typeof fetch = fetch): Promise<Account[]> {
  let main: Inbox;
  let linked: { email: string; mailboxId: number }[];
  try {
    main = parseInbox(await getJson('/directory', undefined, fetchFn));
    linked = parseLinked(await getJson('/linked-mailbox', undefined, fetchFn));
  } catch (err) {
    if (err instanceof SignedOut) {
      return [signedOut('timeweb', i18n.t('timeweb.name'), TIMEWEB_LOGIN_URL)];
    }
    return [failed('timeweb', i18n.t('timeweb.name'), `${WEB}/`, err)];
  }
  const email = await mainEmail(main.mailboxId);
  const boxes: Mailbox[] = [
    { email },
    ...linked
      .filter((l) => l.mailboxId !== main.mailboxId)
      .map((l) => ({ email: l.email, as: l.email })),
  ];
  return Promise.all(
    boxes.map(async (box) => {
      try {
        return (await unreadMailbox(box, fetchFn)).account;
      } catch (err) {
        const name = box.email ?? i18n.t('timeweb.name');
        const id = `timeweb:${box.email ?? main.mailboxId}`;
        return { ...failed('timeweb', name, inboxUrl(main.mailboxId), err), id };
      }
    }),
  );
}

/** Marks one message (not its thread); confirms it left the unread list. */
export async function markTimewebMessageRead(
  account: Account,
  message: Message,
  fetchFn: typeof fetch = fetch,
): Promise<boolean> {
  if (account.provider !== 'timeweb' || !ID.test(message.id)) return false;
  try {
    const session = await timewebSessionItem.getValue();
    if (!session) return false;
    const main = parseInbox(await getJson('/directory', undefined, fetchFn));
    // The token belongs to the mailbox the page is signed in to; never send it for another session
    if (main.mailboxId !== session.mailboxId) return false;
    let box: Mailbox;
    if (account.id === `timeweb:${session.email}`) {
      box = { email: session.email };
    } else {
      const linked = parseLinked(await getJson('/linked-mailbox', undefined, fetchFn)).find(
        (l) => account.id === `timeweb:${l.email}`,
      );
      if (!linked) return false;
      box = { email: linked.email, as: linked.email };
    }
    const before = await unreadMailbox(box, fetchFn);
    if (message.url !== messageUrl(before.inbox.mailboxId, message.id)) return false;
    // Already read elsewhere: done, unless the list is truncated and only pushed it out
    if (!before.account.messages.some((m) => m.id === message.id)) {
      return before.account.unreadCount <= before.account.messages.length;
    }
    const response = await fetchFn(`${API}/message/mark`, {
      method: 'PATCH',
      credentials: 'include',
      cache: 'no-store',
      headers: {
        'Content-Type': 'application/json',
        'X-Csrf': session.csrf,
        ...(box.as ? { 'X-Current-User': currentUserHeader(box.as) } : {}),
      },
      // The web client's own filter shape
      body: JSON.stringify({
        filter: {
          messageIds: [Number(message.id)],
          directoryIds: [before.inbox.id],
          excludeDirectoryIds: [],
          dates: [],
          datePeriods: [],
          from: [],
          to: [],
          threadIds: [],
          query: '',
          onlyFlagged: false,
          onlyUnseen: false,
          onlyWithFiles: false,
        },
        flags: ['seen'],
        action: 'add',
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (response.status === 401) {
      // The token no longer matches the session; forget it so it is never sent again
      await timewebSessionItem.setValue(null);
      return false;
    }
    if (!response.ok) return false;
    for (let check = 0; check < 6; check++) {
      if (check > 0) await new Promise((r) => setTimeout(r, 500));
      const after = await unreadMailbox(box, fetchFn);
      if (!after.account.messages.some((m) => m.id === message.id)) return true;
    }
  } catch {
    // Signed out or network failure: the caller rolls back the optimistic read.
  }
  return false;
}
