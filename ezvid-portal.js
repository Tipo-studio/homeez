const sidebarToggle = document.querySelector(".sidebar-toggle");
sidebarToggle?.addEventListener("click", () => {
  const collapsed = document.body.classList.toggle("is-collapsed");
  sidebarToggle.textContent = collapsed ? "›" : "‹";
  sidebarToggle.setAttribute("aria-expanded", String(!collapsed));
  sidebarToggle.setAttribute("aria-label", collapsed ? "Expand navigation" : "Collapse navigation");
});

const filter = document.querySelector("[data-filter]");
if (filter) {
  const search = filter.querySelector("input");
  const status = filter.querySelector("select");
  const count = filter.querySelector("[data-count]");
  const items = [...document.querySelectorAll("[data-filter-item]")];
  const empty = document.querySelector("[data-empty]");
  const update = () => {
    const query = search.value.trim().toLowerCase();
    const selectedStatus = status?.value;
    let visible = 0;
    for (const item of items) {
      item.hidden = !item.textContent.toLowerCase().includes(query)
        || Boolean(selectedStatus && item.dataset.status !== selectedStatus);
      if (!item.hidden) visible++;
    }
    const label = count.dataset.label;
    count.textContent = count.hasAttribute("data-total")
      ? `${visible} of ${items.length} shown`
      : `${visible} ${label}${visible === 1 ? "" : "s"}`;
    empty.hidden = visible > 0;
  };
  search.addEventListener("input", update);
  status?.addEventListener("change", update);
  update();
}

document.querySelectorAll("[data-demo-key]").forEach(button => {
  button.addEventListener("click", () => {
    const feedback = document.querySelector(".portal-feedback");
    feedback.textContent = "This is an example key. Sign in to the Ezvid portal to manage real keys.";
    feedback.hidden = false;
  });
});

const usageKey = document.querySelector("#usage-key");
usageKey?.addEventListener("change", () => {
  document.querySelector("#usage-scope").textContent = usageKey.selectedIndex
    ? "Usage for Purchased key"
    : "Combined usage across all API keys";
});

const copy = document.querySelector("[data-copy]");
copy?.addEventListener("click", async () => {
  const code = copy.parentElement.querySelector("code");
  const status = document.querySelector("[data-copy-status]");
  try {
    await navigator.clipboard.writeText(code.textContent);
    status.textContent = "Request copied.";
  } catch {
    const selection = window.getSelection();
    const range = document.createRange();
    range.selectNodeContents(code);
    selection.removeAllRanges();
    selection.addRange(range);
    status.textContent = "Request selected. Use your browser’s copy command.";
  }
});

const details = document.querySelector(".order-dialog");
document.querySelectorAll("[data-order-details]").forEach(button => {
  button.addEventListener("click", () => {
    const row = button.closest(".order-row");
    const summary = details.querySelector("[data-order-summary]");
    const description = document.createElement("p");
    description.textContent = `${row.querySelector("h2").textContent.trim()} · ${row.querySelector(".order-price strong").textContent}`;
    const reference = document.createElement("p");
    reference.textContent = row.querySelector(".order-id").textContent;
    summary.replaceChildren(description, row.querySelector(".portal-chips").cloneNode(true), reference);
    details.showModal();
  });
});

const quoteForm = document.querySelector("#quote-form");
const quoteReview = document.querySelector("#quote-review");
if (quoteForm || quoteReview) {
  const providers = [
  ["FreeReels","29cad.png"],
  ["NetShort","86e54.png"],
  ["AnyReel","259c6.png"],
  ["Bonustv","e6f22.png"],
  ["CubeTV","dec4f.png"],
  ["DotDrama","da686.png"],
  ["DramaBite","c4811.png"],
  ["DramaBox","d4c09.png"],
  ["DramaWave","64c99.png"],
  ["FlareFlow","18439.png"],
  ["FlexTV","9de2a.png"],
  ["FlickReels","9fb43.png"],
  ["GoodShort","a8a13.png"],
  ["HappyShort","28a04.png"],
  ["HotMiniDrama","f3cee.png"],
  ["iDrama","06725.png"],
  ["Joyreels","80b7a.png"],
  ["KalosTV","aaa8b.png"],
  ["LuminaReels","056e7.png"],
  ["Melolo","7ffcd.png"],
  ["MeloShort","ad2da.png"],
  ["MicroDrama","c98ea.png"],
  ["MoboReels","0f3c1.png"],
  ["PineDrama","9d32e.png"],
  ["RapidTV","be63d.png"],
  ["RaptDrama","80167.png"],
  ["Reelife","3d467.png"],
  ["ReelShort","0aa2e.png"],
  ["SarosTV","71813.png"],
  ["Serial+","c6c64.png"],
  ["ShortMax","f8b9c.png"],
  ["ShortsWave","7fc74.png"],
  ["SnackShort","cebad.png"],
  ["Stardusttv2","f27f4.png"],
  ["StarShort","dc490.png"],
  ["StoryReel","e8c11.png"],
  ["Velolo","e6006.png"],
  ["Vibeshort","98bb5.png"],
  ["Vigloo","aadc0.png"],
  ["MyDrama","ac069.png"],
  ["BiliTV","e8cc6.png"],
  ["Bstation","030a9.png"],
  ["DramaNova","ef110.png"],
  ["FunDrama","571cf.png"],
  ["Gold Drama","92e85.png"],
  ["TopDrama","fcc92.png"],
  ["MiniTv","f35a5.png"],
  ["ReelBuzz","dedf8.png"],
  ["BlinkDrama","fc74d.png"],
  ["Drama Pops","3bed5.png"],
  ["MoreShort","4138d.png"],
  ["Playlet","34a2c.png"],
  ["PopDrama","54ffa.png"],
  ["Shortical","d6319.png"],
  ["SixthShort","68faa.png"],
  ["ToonShort","c4d65.png"],
  ].map(([name, icon], index) => ({
    name,
    icon,
    status: index < 40 ? "available" : index < 46 ? "maintenance" : "upcoming",
    price: index < 2 ? 0 : 2,
  }));
  const prices = { "1M": 3.5, "5M": 5, "20M": 10 };
  const query = new URLSearchParams(location.search);
  const requested = query.has("provider") ? query.getAll("provider") : ["FreeReels", "NetShort"];
  const selected = new Set(providers.filter(provider => provider.status === "available" && requested.includes(provider.name)).map(provider => provider.name));
  let quota = Object.hasOwn(prices, query.get("quota")) ? query.get("quota") : "5M";
  const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

  function providerImage(provider) {
    const image = document.createElement("img");
    image.src = `assets/ezvid/${provider.icon}`;
    image.className = "provider-icon";
    image.alt = "";
    return image;
  }

  function quoteQuery() {
    const params = new URLSearchParams({ quota });
    for (const name of selected) params.append("provider", name);
    return params.toString();
  }

  function updateSummary() {
    const chosen = providers.filter(provider => selected.has(provider.name));
    const list = document.querySelector("[data-selection]");
    const rows = chosen.map(provider => {
      const row = document.createElement("li");
      const chip = document.createElement("span");
      chip.className = "provider-chip";
      chip.append(providerImage(provider), provider.name);
      row.append(chip, money.format(provider.price));
      return row;
    });
    if (!rows.length) {
      const empty = document.createElement("li");
      empty.textContent = "No providers selected";
      rows.push(empty);
    }
    list.replaceChildren(...rows);
    const total = chosen.reduce((cost, provider) => cost + provider.price, prices[quota]);
    document.querySelector("[data-quota]").textContent = `${quota} requests`;
    document.querySelector("[data-quota-price]").textContent = money.format(prices[quota]);
    document.querySelector("[data-total-price]").textContent = money.format(total);
    if (quoteForm) {
      quoteForm.querySelector("[data-selected-count]").textContent = `${selected.size} selected`;
      quoteForm.querySelector('button[type="submit"]').disabled = !selected.size;
    }
  }

  if (quoteForm) {
    const grid = document.querySelector("#quote-providers");
    const search = quoteForm.querySelector('input[type="search"]');
    const filters = [...quoteForm.querySelectorAll("[data-provider-filter]")];
    const more = quoteForm.querySelector("[data-provider-more]");
    const empty = quoteForm.querySelector("#no-providers");
    let availability = "available";
    let limit = 20;

    function renderProviders() {
      const term = search.value.trim().toLowerCase();
      const visible = providers.filter(provider => (availability === "all" || provider.status === availability)
        && provider.name.toLowerCase().includes(term));
      const cards = visible.slice(0, limit).map(provider => {
        const card = document.createElement("label");
        card.className = "portal-panel provider-card";
        const input = document.createElement("input");
        input.type = "checkbox";
        input.checked = selected.has(provider.name);
        input.disabled = provider.status !== "available";
        input.addEventListener("change", () => {
          if (input.checked) selected.add(provider.name);
          else selected.delete(provider.name);
          updateSummary();
        });
        const price = document.createElement("small");
        price.textContent = provider.status === "maintenance" ? "Maintenance"
          : provider.status === "upcoming" ? "Coming soon"
          : provider.price ? `${money.format(provider.price)} / 30 days` : "Free";
        card.append(input, providerImage(provider), provider.name, price);
        return card;
      });
      grid.replaceChildren(...cards);
      empty.hidden = visible.length > 0;
      more.hidden = visible.length <= limit;
    }

    filters.forEach(button => button.addEventListener("click", () => {
      availability = button.dataset.providerFilter;
      limit = 20;
      filters.forEach(filterButton => filterButton.setAttribute("aria-pressed", String(filterButton === button)));
      renderProviders();
    }));
    search.addEventListener("input", () => {
      limit = 20;
      renderProviders();
    });
    more.addEventListener("click", () => {
      const firstNewIndex = limit;
      limit += 20;
      renderProviders();
      grid.children[firstNewIndex]?.querySelector("input:not(:disabled)")?.focus();
    });
    quoteForm.elements.quota.value = quota;
    quoteForm.addEventListener("change", event => {
      if (event.target.name !== "quota") return;
      quota = event.target.value;
      updateSummary();
    });
    quoteForm.addEventListener("submit", event => {
      event.preventDefault();
      if (selected.size) location.href = `ezvid-review.html?${quoteQuery()}`;
    });
    renderProviders();
  } else {
    document.querySelector(".portal-heading .portal-button").href = `ezvid-pricing.html?${quoteQuery()}`;
  }
  updateSummary();
}

if (new URLSearchParams(location.search).get("next") === "review") {
  document.querySelectorAll("[data-official-login]").forEach(link => {
    link.href = "https://drama.ezvid.net/login?next=%2Fcreate-key";
  });
}
