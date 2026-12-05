export function openDialog(d: HTMLDialogElement) {
  if (d.open) return;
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
  if (!esc) d.addEventListener('keydown', (e) => { if (e.key === 'Escape') e.preventDefault(); });   // Chrome closes on a second Esc unless the key itself is blocked
  d.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    if ((backdrop && t === d) || t.closest('[data-close]')) closeDialog(d);   // backdrop or X
  });
}
