// The page for choosing the family password. Everything happens in this browser, and the password is never sent.
(() => {
  const $ = (id) => document.getElementById(id);
  const LETTERS = 'abcdefghjkmnpqrstuvwxyz23456789'; // Leaves out look-alikes such as l and 1.

  function suggest() {
    const pick = () => {
      let n;
      do [n] = crypto.getRandomValues(new Uint8Array(1)); while (n >= 248); // 248 is 8 × 31, so each letter is as likely.
      return LETTERS[n % LETTERS.length];
    };
    return Array.from({ length: 4 }, () => Array.from({ length: 5 }, pick).join('')).join('-');
  }

  $('password').value = suggest();

  $('setup-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const password = $('password').value.trim();
    $('error').textContent = '';
    if (password.length < 16) {
      $('error').textContent = 'Use 16 or more characters. A few random words work well.';
      return;
    }
    $('password').disabled = $('make').disabled = true;
    $('status').textContent = '';
    $('make').textContent = 'Working…';
    $('code').value = JSON.stringify(await familyLock.create(password));
    $('password').disabled = $('make').disabled = false;
    $('make').textContent = 'Make the code';
    $('result').hidden = false;
    $('copy').focus();
  });

  $('password').addEventListener('input', () => { $('result').hidden = true; }); // The code no longer matches.

  $('copy').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText($('code').value);
      $('status').textContent = 'Copied.';
    } catch {
      $('code').select();
      $('status').textContent = 'Select the code and copy it.';
    }
  });
})();
