import { describe, expect, it } from 'vitest';
import { withoutDisconnected } from '../lib/disconnected';
import { type KnownMailbox, rememberMailboxes, withKnownMailboxes } from '../lib/known-mailboxes';
import { GMAIL_LOGIN_URL } from '../lib/providers/gmail';
import { TIMEWEB_LOGIN_URL, TIMEWEB_MAIL_URL } from '../lib/providers/timeweb';
import { type Account, failed, isSignInPrompt, signedOut } from '../lib/providers/types';

const box = (email: string, provider: Account['provider'] = 'timeweb'): Account => ({
  id: `${provider}:${email}`,
  provider,
  email,
  status: 'ok',
  unreadCount: 1,
  inboxUrl: `https://${provider}.example/inbox/${email}`,
  messages: [],
});

const known = (...accounts: Account[]): KnownMailbox[] => rememberMailboxes([], accounts);

describe('rememberMailboxes', () => {
  it('remembers checked mailboxes, not service cards or mailboxes without an address', () => {
    const list = rememberMailboxes(
      [],
      [
        box('a@uchim.io'),
        { ...box('b@uchim.io'), status: 'error' },
        signedOut('gmail', 'Gmail', '#'),
        { ...box('Timeweb Mail'), id: 'timeweb:46794' },
      ],
    );
    expect(list.map((k) => k.id)).toEqual(['timeweb:a@uchim.io']);
  });

  it('keeps the same list when nothing changed, so nothing is written', () => {
    const list = known(box('a@uchim.io'));
    expect(rememberMailboxes(list, [box('a@uchim.io')])).toBe(list);
  });
});

describe('an internationalized domain', () => {
  const unicode = box('hello@домшеф.рф');
  const punycode = {
    ...box('Hello@XN--D1ACUH6AW.XN--P1AI'),
    id: 'timeweb:hello@xn--d1acuh6aw.xn--p1ai',
  };

  it('is one mailbox whether spelled in Unicode or Punycode', () => {
    expect(withKnownMailboxes([punycode], known(unicode))).toEqual([punycode]);
  });

  it('is remembered once', () => {
    expect(rememberMailboxes(known(unicode), [punycode]).map((k) => k.id)).toEqual([punycode.id]);
  });
});

describe('withKnownMailboxes', () => {
  const a = box('a@uchim.io');
  const b = box('b@uchim.io');

  it('keeps a mailbox the service stopped listing, as signed out with a sign-in link', () => {
    const prompt = signedOut('timeweb', 'Timeweb Mail', TIMEWEB_LOGIN_URL);
    const result = withKnownMailboxes([prompt], known(a, b));
    const shown = result.filter((x) => !isSignInPrompt(x));
    expect(shown).toEqual([
      expect.objectContaining({ id: a.id, email: a.email, status: 'signed-out' }),
      expect.objectContaining({ id: b.id, email: b.email, status: 'signed-out' }),
    ]);
    expect(shown.every((x) => x.inboxUrl === TIMEWEB_LOGIN_URL && x.unreadCount === 0)).toBe(true);
  });

  it('keeps one signed-out mailbox among the ones still signed in, next to them', () => {
    const other = box('c@gmail.com', 'gmail');
    const result = withKnownMailboxes([a, other], known(a, b));
    expect(result.map((x) => [x.id, x.status])).toEqual([
      [a.id, 'ok'],
      [b.id, 'signed-out'],
      [other.id, 'ok'],
    ]);
  });

  it('sends a Gmail mailbox to Google sign-in: its /u/N link may now open another account', () => {
    const g1 = box('one@gmail.com', 'gmail');
    const g2 = box('two@gmail.com', 'gmail');
    const [, expired] = withKnownMailboxes([g1], known(g1, g2));
    expect(expired).toMatchObject({ id: g2.id, inboxUrl: GMAIL_LOGIN_URL });
  });

  it('sends a Timeweb mailbox missing from the session to the web mail, where it is added back', () => {
    // Signing in on /login would replace the session and drop the mailboxes still in it
    const [, expired] = withKnownMailboxes([a], known(a, b));
    expect(expired).toMatchObject({ id: b.id, inboxUrl: TIMEWEB_MAIL_URL });
  });

  it('shows the mailbox normally again once it is listed', () => {
    expect(withKnownMailboxes([a, b], known(a, b))).toEqual([a, b]);
  });

  it('adds nothing for a service that was not queried or whose whole check failed', () => {
    expect(withKnownMailboxes([], known(a))).toEqual([]);
    const error = failed('timeweb', 'Timeweb Mail', '#', new Error('HTTP 502'));
    expect(withKnownMailboxes([error], known(a))).toEqual([error]);
  });

  it('a mailbox disconnected in the settings stays hidden', () => {
    const prompt = signedOut('timeweb', 'Timeweb Mail', TIMEWEB_LOGIN_URL);
    const merged = withKnownMailboxes([prompt], known(a, b));
    const shown = withoutDisconnected(merged, [{ key: a.id, provider: 'timeweb', label: a.email }]);
    expect(shown.map((x) => x.id)).toEqual([prompt.id, b.id]);
  });
});
