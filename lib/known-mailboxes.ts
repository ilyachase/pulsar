import { storage } from 'wxt/utils/storage';
import { isOrderable } from './order';
import { GMAIL_LOGIN_URL } from './providers/gmail';
import { TIMEWEB_MAIL_URL } from './providers/timeweb';
import type { Account, ProviderId } from './providers/types';

/**
 * A mailbox Pulsar has checked successfully at least once. When the mail service stops listing it
 * (the sign-in ended), the popup keeps showing it as signed out instead of silently dropping it,
 * until the user signs in again or disconnects it.
 */
export interface KnownMailbox {
  id: string;
  provider: ProviderId;
  email: string;
  inboxUrl: string;
}

export const knownMailboxesItem = storage.defineItem<KnownMailbox[]>('local:knownMailboxes', {
  fallback: [],
});

/**
 * One mailbox, however the service spells its address: case aside, an internationalized domain
 * comes as Unicode (домшеф.рф) from one API and as Punycode (xn--…) from another.
 */
export function sameMailbox(a: { provider: ProviderId; email: string }, b: typeof a): boolean {
  return a.provider === b.provider && addressKey(a.email) === addressKey(b.email);
}

function addressKey(email: string): string {
  const at = email.lastIndexOf('@');
  if (at < 0) return email.toLowerCase();
  let domain = email.slice(at + 1);
  try {
    domain = new URL(`http://${domain}`).hostname;
  } catch {
    // not a host name: compare as is
  }
  return `${email.slice(0, at)}@${domain}`.toLowerCase();
}

/**
 * Adds or updates every mailbox checked successfully; the same array when nothing changed.
 * Only mailboxes with an address: one still named after its service (Timeweb's main mailbox before
 * the mail page reported it) changes its id once the address is known.
 */
export function rememberMailboxes(known: KnownMailbox[], fetched: Account[]): KnownMailbox[] {
  let next = known;
  for (const a of fetched) {
    if (a.status !== 'ok' || !isOrderable(a) || !a.email.includes('@')) continue;
    const entry: KnownMailbox = {
      id: a.id,
      provider: a.provider,
      email: a.email,
      inboxUrl: a.inboxUrl,
    };
    // The same address under another id (spelled differently) is the same mailbox: no duplicate
    const i = next.findIndex((k) => k.id === a.id || sameMailbox(k, a));
    const old = next[i];
    if (old && old.id === entry.id && old.email === entry.email && old.inboxUrl === entry.inboxUrl)
      continue;
    next = i < 0 ? [...next, entry] : next.with(i, entry);
  }
  return next;
}

/**
 * Where a mailbox that dropped out while others of its service are still signed in signs in again,
 * when its own inbox link won't do:
 * - Gmail addresses mailboxes by their sign-in order (/u/1), which shifts once one is gone, so the
 *   inbox link could open another account.
 * - Timeweb keeps one session per browser (a single __Host- cookie); other mailboxes join it via
 *   "Add account" in the web mail, a dialog with no link of its own. Signing in on /login would
 *   replace the session and drop the mailboxes in it.
 */
const SIGN_IN_ALONGSIDE: Partial<Record<ProviderId, string>> = {
  gmail: GMAIL_LOGIN_URL,
  timeweb: TIMEWEB_MAIL_URL,
};

/**
 * Where an expired mailbox's sign-in button leads: the service's own sign-in page when the whole
 * service reported being signed out; otherwise the mailbox's inbox, which sends a signed-out
 * visitor to sign in (or the page above for services where that would be wrong).
 */
function signInUrl(k: KnownMailbox, prompt: Account | undefined): string {
  if (prompt) return prompt.inboxUrl;
  return SIGN_IN_ALONGSIDE[k.provider] ?? k.inboxUrl;
}

/**
 * Known mailboxes the check no longer listed come back as "signed out" cards in their provider's
 * place. Only for providers this check answered: a provider not queried (disconnected, WorkMail
 * without its URL) lists nothing at all. A failed check of the whole service shows its own error.
 */
export function withKnownMailboxes(fetched: Account[], known: KnownMailbox[]): Account[] {
  const result = [...fetched];
  for (const k of known) {
    if (fetched.some((a) => a.id === k.id || sameMailbox(a, k))) continue;
    const own = result.filter((a) => a.provider === k.provider);
    if (own.length === 0) continue;
    const service = own.find((a) => !isOrderable(a));
    if (service?.status === 'error') continue;
    const card: Account = {
      id: k.id,
      provider: k.provider,
      email: k.email,
      status: 'signed-out',
      unreadCount: 0,
      inboxUrl: signInUrl(k, service),
      messages: [],
    };
    // After the provider's last card, so mailboxes of one service stay together
    const last = result.lastIndexOf(own[own.length - 1] as Account);
    result.splice(last + 1, 0, card);
  }
  return result;
}
