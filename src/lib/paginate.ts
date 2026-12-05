// Paginates the children of `list`. Add ?per=2 to the page URL to preview pagination with few items.
export function paginate(list: HTMLElement, pager: HTMLElement, fallback: number, scrollTo?: HTMLElement) {
  const per = Number(new URLSearchParams(location.search).get('per'));
  const size = per > 0 ? per : fallback;
  const items = Array.from(list.children) as HTMLElement[];
  const pages = Math.max(1, Math.ceil(items.length / size));
  let page = 1;

  function render(scroll = false) {
    items.forEach((el, i) => {
      const start = (page - 1) * size, on = i >= start && i < start + size;
      el.hidden = !on; el.classList.remove('pop');
      if (on) { void el.offsetWidth; el.style.animationDelay = Math.min(i - start, 12) * 45 + 'ms'; el.classList.add('pop'); }
    });
    pager.hidden = pages <= 1; pager.innerHTML = '';
    if (pages > 1) {
      const add = (text: string, p: number, on = false, off = false, label = '') => {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'chip' + (on ? ' on' : ''); b.textContent = text; b.disabled = off; b.dataset.page = String(p);
        if (label) b.setAttribute('aria-label', label);
        pager.appendChild(b);
      };
      add('‹', page - 1, false, page === 1, 'Previous page');
      for (let p = 1; p <= pages; p++) add(String(p), p, p === page);
      add('›', page + 1, false, page === pages, 'Next page');
    }
    if (scroll) (scrollTo ?? list).scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  pager.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('button[data-page]');
    if (b) { page = Number(b.dataset.page); render(true); }
  });
  render();
}
