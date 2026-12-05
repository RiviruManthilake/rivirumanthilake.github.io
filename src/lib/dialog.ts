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
export function wireDialog(d: HTMLDialogElement) {
  d.addEventListener('cancel', (e) => { e.preventDefault(); closeDialog(d); });   // Esc
  d.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    if (t === d || t.closest('[data-close]')) closeDialog(d);                      // backdrop or X
  });
}
