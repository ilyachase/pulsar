/**
 * Timeweb Mail keeps the signed-in mailbox (user_data_key) and the CSRF token its login response set
 * (user_csrf_token) only in localStorage; no API call returns them. Report them so the background
 * can name the main mailbox and mark its mail read. Both are {"value": "<JSON>", "expiredAt"}.
 * Signing in or out happens inside this page without a reload, so it is watched while open.
 */
export default defineContentScript({
  matches: ['https://mail.timeweb.com/*'],
  runAt: 'document_idle',
  main() {
    const read = (key: string): unknown => {
      try {
        const raw = localStorage.getItem(key);
        return raw ? JSON.parse((JSON.parse(raw) as { value: string }).value) : null;
      } catch {
        return null;
      }
    };
    const state = () => {
      const user = read('user_data_key') as {
        mailbox?: unknown;
        domain?: unknown;
        settings?: { mailboxId?: unknown };
      } | null;
      const csrf = read('user_csrf_token');
      if (!user?.mailbox || !user.domain || typeof csrf !== 'string') return null;
      return {
        email: `${user.mailbox}@${user.domain}`,
        mailboxId: user.settings?.mailboxId,
        csrf,
      };
    };
    let last: string | undefined;
    const publish = () => {
      const session = state();
      const key = JSON.stringify(session);
      if (key === last) return;
      last = key;
      // The extension may have been reloaded under this page
      browser.runtime.sendMessage({ type: 'timeweb-session', session }).catch(() => {});
    };
    publish();
    setInterval(publish, 3_000);
  },
});
