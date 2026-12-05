function initWork() {
  const root = document.querySelector<HTMLElement>("[data-work-page]");
  if (!root || root.dataset.bound) return;
  root.dataset.bound = "1";
  const per = Number(new URLSearchParams(location.search).get("per"));
  const size = per > 0 ? per : Number(root.dataset.size) || 25;
  const items = Array.from(root.querySelectorAll<HTMLElement>(".item"));
  const bar = root.querySelector(".filters") as HTMLElement;
  const pager = root.querySelector(".pager") as HTMLElement;
  const empty = root.querySelector(".empty") as HTMLElement;
  let filter = "all",
    page = 1;

  bar.querySelectorAll<HTMLElement>("button").forEach((b) => {
    const k = b.dataset.filter!;
    if (k !== "all" && !items.some((i) => i.dataset.type === k))
      b.hidden = true; // hide categories with no work
  });

  function render(scroll = false) {
    const match = items.filter(
      (i) => filter === "all" || i.dataset.type === filter,
    );
    const pages = Math.max(1, Math.ceil(match.length / size));
    page = Math.min(page, pages);
    const show = match.slice((page - 1) * size, page * size);
    items.forEach((i) => {
      i.hidden = !show.includes(i);
      i.classList.remove("pop");
    });
    show.forEach((i, k) => {
      void i.offsetWidth;
      i.style.animationDelay = Math.min(k, 12) * 45 + "ms";
      i.classList.add("pop");
    });
    empty.hidden = match.length > 0;
    pager.hidden = pages <= 1;
    pager.innerHTML = "";
    if (pages > 1) {
      const add = (
        text: string,
        p: number,
        on = false,
        off = false,
        label = "",
      ) => {
        const b = document.createElement("button");
        b.className = "chip" + (on ? " on" : "");
        b.textContent = text;
        b.disabled = off;
        b.dataset.page = String(p);
        if (label) b.setAttribute("aria-label", label);
        pager.appendChild(b);
      };
      add("‹", page - 1, false, page === 1, "Previous page");
      for (let p = 1; p <= pages; p++) add(String(p), p, p === page);
      add("›", page + 1, false, page === pages, "Next page");
    }
    if (scroll) bar.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  bar.addEventListener("click", (e) => {
    const b = (e.target as HTMLElement).closest("button");
    if (!b) return;
    bar
      .querySelectorAll("button")
      .forEach((x) => x.classList.toggle("on", x === b));
    filter = b.dataset.filter!;
    page = 1;
    render();
  });
  pager.addEventListener("click", (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>(
      "button[data-page]",
    );
    if (b) {
      page = Number(b.dataset.page);
      render(true);
    }
  });
  render();
}
document.addEventListener("astro:page-load", initWork);
initWork();

export {};
