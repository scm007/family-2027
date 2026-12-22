// Runs on an opened page: offers a link that opens it without typing the password, and locks it again.
(() => {
  const key = familyLock.saved.get();
  const box = document.getElementById('share');

  document.getElementById('lock').addEventListener('click', () => {
    familyLock.saved.clear();
    location.reload();
  });

  if (!key) return;
  box.hidden = false;
  box.querySelector('button').addEventListener('click', async () => {
    const link = `${location.origin}${location.pathname}#key=${key}`;
    const status = box.querySelector('[role=status]');
    try {
      await navigator.clipboard.writeText(link);
      status.textContent = 'Copied.';
    } catch {
      status.textContent = `Copy this: ${link}`;
    }
  });
})();
