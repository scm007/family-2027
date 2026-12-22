// Runs on a locked page: opens it with the key in the link, the remembered key, or the password.
(() => {
  const $ = (id) => document.getElementById(id);
  const locked = JSON.parse($('locked').textContent);
  const tidyAddress = () => history.replaceState(null, '', location.pathname);

  /** Puts the opened page in place of the password form. The styles are already loaded. */
  function show(html) {
    const opened = new DOMParser().parseFromString(html, 'text/html');
    document.title = opened.title;
    document.body.replaceWith(opened.body);
    for (const { src } of opened.querySelectorAll('script[src]:not([src$="/lock.js"])')) { // This page has lock.js.
      document.head.append(Object.assign(document.createElement('script'), { src }));
    }
  }

  async function openWith(key) {
    let html;
    try {
      html = await familyLock.open(locked, familyLock.toBytes(key));
    } catch {
      return false;
    }
    familyLock.saved.set(key);
    show(html);
    return true;
  }

  async function start() {
    const fromLink = location.hash.match(/^#key=([\w-]{0,43})/)?.[1]; // Apps sometimes add things to the end of a link.
    if (fromLink !== undefined) {
      tidyAddress(); // So the key isn't bookmarked or copied by accident.
      if (await openWith(fromLink)) return;
    }
    const remembered = familyLock.saved.get();
    if (remembered && await openWith(remembered)) return;
    if (fromLink !== undefined) $('error').textContent = 'That link is out of date or incomplete. Type the password, or ask for a new link.';
    $('unlock').hidden = false;
    $('password').focus();
  }

  $('show').addEventListener('click', () => {
    const hidden = $('password').type === 'password';
    $('password').type = hidden ? 'text' : 'password';
    $('show').textContent = hidden ? 'Hide what I’m typing' : 'Show what I’m typing';
  });

  $('unlock-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    $('error').textContent = '';
    $('open').disabled = true;
    const { salt, rounds } = locked.lock;
    const key = await familyLock.keyFrom($('password').value.trim(), familyLock.toBytes(salt), rounds);
    if (await openWith(familyLock.toText(key))) return;
    $('open').disabled = false;
    $('error').textContent = 'That password didn’t work. Check it and try again.';
    $('password').focus();
  });

  addEventListener('hashchange', () => location.hash.startsWith('#key=') && location.reload());
  start();
})();
