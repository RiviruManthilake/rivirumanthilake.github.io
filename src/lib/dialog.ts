const saved = new WeakMap<HTMLDialogElement, { y: number; body: HTMLElement }>();

// closing a dialog hands focus back to the button that opened it, which can scroll the page a few pixels.
// This remembers the scroll position on open and puts it back on close, unless the page was swapped
// or the code that closed the dialog moved the page on purpose (it sets data-no-restore).
function guard(d: HTMLDialogElement) {
  if (d.dataset.scrollGuard) return;
  d.dataset.scrollGuard = '1';
  d.addEventListener('close', () => {
    const s = saved.get(d);
    if (d.dataset.noRestore) { delete d.dataset.noRestore; return; }
    if (!s || s.body !== document.body) return;   // a page navigation replaced the body: leave scrolling alone
    const back = () => { if (Math.abs(window.scrollY - s.y) > 0.5) window.scrollTo({ top: s.y, left: 0, behavior: 'instant' }); };
    back(); requestAnimationFrame(back); setTimeout(back, 80);
  });
}

export function openDialog(d: HTMLDialogElement) {
  if (d.open) return;
  saved.set(d, { y: window.scrollY, body: document.body });
  guard(d);
  d.classList.remove('closing');
  d.showModal();
}
export function closeDialog(d: HTMLDialogElement) {
  if (!d.open || d.classList.contains('closing')) return;
  d.classList.add('closing');
  setTimeout(() => { d.close(); d.classList.remove('closing'); }, 260);
}
export function wireDialog(d: HTMLDialogElement, opts: { backdrop?: boolean; esc?: boolean } = {}) {
  const { backdrop = true, esc = true } = opts;
  d.addEventListener('cancel', (e) => { e.preventDefault(); if (esc) closeDialog(d); });   // Esc
  if (!esc) d.addEventListener('keydown', (e) => { if (e.key === 'Escape') e.preventDefault(); });
  d.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    if ((backdrop && t === d) || t.closest('[data-close]')) closeDialog(d);   // backdrop or X
  });
}
