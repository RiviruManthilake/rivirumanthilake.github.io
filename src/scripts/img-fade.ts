// Marks images as loaded (or failed) so the CSS can swap the shimmer for the picture.
// The listeners are capture-phase on the document, so they also catch images the viewer creates later.
const done = (img: HTMLImageElement) => img.classList.add(img.naturalWidth > 0 ? 'is-loaded' : 'is-failed');

document.addEventListener('load', (e) => { if (e.target instanceof HTMLImageElement) e.target.classList.add('is-loaded'); }, true);
document.addEventListener('error', (e) => { if (e.target instanceof HTMLImageElement) e.target.classList.add('is-failed'); }, true);

// images that finished loading before this script ran (cached or above the fold)
function scan() {
  document.querySelectorAll<HTMLImageElement>('button.card[data-work] img, .media img').forEach((img) => {
    if (img.complete && !img.classList.contains('is-loaded') && !img.classList.contains('is-failed')) done(img);
  });
}
document.addEventListener('DOMContentLoaded', scan);
document.addEventListener('astro:page-load', scan);
scan();

export {};
