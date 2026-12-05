import { paginate } from "../lib/paginate";
  function init() {
    document.querySelectorAll<HTMLElement>("[data-paged]").forEach((list) => {
      if (list.dataset.bound) return;
      list.dataset.bound = "1";
      paginate(
        list,
        list.nextElementSibling as HTMLElement,
        Number(list.dataset.size) || 9,
        list.closest("section") as HTMLElement,
      );
    });
  }
  document.addEventListener("astro:page-load", init);
  init();
