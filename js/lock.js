// The family password, in the browser. Used by every locked page and by the setup page.
//
// Setting up makes a pair of keys. The public one goes in lock.json, and anyone holding it can lock pages.
// The private one opens them, and it is stored only in locked form, under a key worked out from the password.
// So publishing needs no secret, and nothing in either repository opens the site.
const familyLock = (() => {
  const STORAGE = 'family-site-key';
  const ROUNDS = 1_000_000;
  const RSA = { name: 'RSA-OAEP', hash: 'SHA-256' };
  const { subtle } = crypto;

  const toText = (bytes) => btoa(Array.from(new Uint8Array(bytes), (b) => String.fromCharCode(b)).join(''))
    .replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
  const toBytes = (text) => Uint8Array.from(atob(text.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0));
  const random = (length) => crypto.getRandomValues(new Uint8Array(length));
  const aesKey = (bytes, use) => subtle.importKey('raw', bytes, 'AES-GCM', false, [use]);

  /** Slow on purpose, so that guessing passwords is slow too. */
  async function keyFrom(password, salt, iterations) {
    const material = await subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
    return new Uint8Array(await subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, material, 256));
  }

  /** Shows whether a code was damaged on its way to lock.json. */
  async function checkOf({ publicKey, salt, rounds, iv, privateKey }) {
    const text = [publicKey, salt, rounds, iv, privateKey].join(' ');
    return toText(await subtle.digest('SHA-256', new TextEncoder().encode(text)));
  }

  /** Makes the contents of lock.json. It is safe to share, because only the password opens it. */
  async function create(password) {
    const pair = await subtle.generateKey({ ...RSA, modulusLength: 3072, publicExponent: new Uint8Array([1, 0, 1]) }, true, ['encrypt', 'decrypt']);
    const salt = random(16);
    const iv = random(12);
    const key = await aesKey(await keyFrom(password, salt, ROUNDS), 'encrypt');
    const locked = await subtle.encrypt({ name: 'AES-GCM', iv }, key, await subtle.exportKey('pkcs8', pair.privateKey));
    const lock = {
      publicKey: toText(await subtle.exportKey('spki', pair.publicKey)),
      salt: toText(salt), rounds: ROUNDS, iv: toText(iv), privateKey: toText(locked),
    };
    return { ...lock, check: await checkOf(lock) };
  }

  /** Opens a locked page. Throws if the key is wrong. */
  async function open({ lock, page }, key) {
    const pkcs8 = await subtle.decrypt({ name: 'AES-GCM', iv: toBytes(lock.iv) }, await aesKey(key, 'decrypt'), toBytes(lock.privateKey));
    const privateKey = await subtle.importKey('pkcs8', pkcs8, RSA, false, ['decrypt']);
    const pageKey = await aesKey(await subtle.decrypt(RSA, privateKey, toBytes(page.key)), 'decrypt');
    return new TextDecoder().decode(await subtle.decrypt({ name: 'AES-GCM', iv: toBytes(page.iv) }, pageKey, toBytes(page.data)));
  }

  // The key this device remembers. Some browsers block storage; then the password is asked for on each page.
  const saved = {
    get() { try { return localStorage.getItem(STORAGE); } catch { return null; } },
    set(value) { try { localStorage.setItem(STORAGE, value); } catch { /* Not remembered. */ } },
    clear() { try { localStorage.removeItem(STORAGE); } catch { /* Nothing was stored. */ } },
  };

  return { create, keyFrom, open, saved, toBytes, toText };
})();
