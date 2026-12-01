class MalikiCarousel extends HTMLElement {
  connectedCallback() {
    this.track = this.querySelector('[data-mk-track]');
    this.querySelectorAll('[data-mk-scroll]').forEach((button) => {
      button.addEventListener('click', () => {
        if (!this.track) return;
        const direction = Number(button.dataset.mkScroll || 1);
        const directionFactor = getComputedStyle(this).direction === 'rtl' ? -1 : 1;
        this.track.scrollBy({
          left: direction * directionFactor * this.track.clientWidth * 0.72,
          behavior: 'smooth',
        });
      });
    });
  }
}

if (!customElements.get('maliki-carousel')) customElements.define('maliki-carousel', MalikiCarousel);

class MalikiMobilePreview extends HTMLElement {
  static observedAttributes = ['data-card-limit'];

  #mobile = matchMedia('(max-width: 749px)');
  #originalPositions = new Map();
  #childrenObserver = new MutationObserver(() => this.#update());

  connectedCallback() {
    this.#mobile.addEventListener('change', this.#update);
    this.#childrenObserver.observe(this, { childList: true });
    this.#update();
  }

  disconnectedCallback() {
    this.#mobile.removeEventListener('change', this.#update);
    this.#childrenObserver.disconnect();
    this.#restoreCards();
  }

  attributeChangedCallback(name, previous, current) {
    if (previous === current || !this.isConnected) return;
    this.#restoreCards();
    this.#update();
  }

  #update = () => {
    const source = this.querySelector(':scope > [data-mk-preview-source]');
    const preview = this.querySelector(':scope > [data-mk-preview-content]');
    const grid = preview?.querySelector('[data-mk-preview-grid]');
    if (!source || !grid) return;

    if (!this.#mobile.matches) {
      this.#restoreCards();
      preview.hidden = true;
      source.hidden = false;
      return;
    }

    const limit = Number(this.dataset.cardLimit);
    const extras = this.querySelector(':scope > [data-mk-preview-extras]');
    const cards = [...source.querySelectorAll('.resource-list__item')];
    if (extras) cards.push(...extras.content.querySelectorAll('.resource-list__item'));
    const visibleCards = cards.slice(0, limit);
    if (!visibleCards.length || this.#originalPositions.size) return;

    // Keep the same cards and their Shopify editor metadata at both widths.
    for (const card of visibleCards) {
      const position = document.createComment('mobile preview card');
      card.before(position);
      this.#originalPositions.set(card, position);
      grid.append(card);
    }
    source.hidden = true;
    preview.hidden = false;
  };

  #restoreCards() {
    for (const [card, position] of this.#originalPositions) position.replaceWith(card);
    this.#originalPositions.clear();
  }
}

if (!customElements.get('maliki-mobile-preview')) {
  customElements.define('maliki-mobile-preview', MalikiMobilePreview);
}

const menuDrawer = document.querySelector('[data-mk-menu]');
const menuOpener = document.querySelector('[data-mk-menu-open]');

function keepDropdownInView(branch) {
  const dropdown = branch.querySelector('.mk-menu-branch__links');
  dropdown.style.translate = '';
  const { left, right } = dropdown.getBoundingClientRect();
  const pageWidth = document.documentElement.clientWidth;
  if (left < 8) dropdown.style.translate = `${8 - left}px`;
  else if (right > pageWidth - 8) dropdown.style.translate = `${pageWidth - 8 - right}px`;
}

document.addEventListener('toggle', (event) => {
  if (event.target.open && event.target.matches('.mk-header__category-nav .mk-menu-branch')) {
    keepDropdownInView(event.target);
  }
}, true);

window.addEventListener('resize', () => {
  document.querySelectorAll('.mk-header__category-nav .mk-menu-branch[open]').forEach(keepDropdownInView);
});

function setMenuOpen(open) {
  if (!menuDrawer) return;
  menuDrawer.hidden = !open;
  menuOpener?.setAttribute('aria-expanded', String(open));
  document.documentElement.classList.toggle('mk-menu-is-open', open);
  if (open) menuDrawer.querySelector('[data-mk-menu-close]')?.focus();
  else menuOpener?.focus();
}

document.addEventListener('click', (event) => {
  const expand = event.target.closest('[data-mk-catalog-expand]');
  if (expand) {
    const preview = expand.closest('[data-mk-catalog-preview]');
    if (preview) {
      preview.removeAttribute('data-mk-catalog-preview');
      const firstExtra = preview.querySelector('.mk-mobile-preview-extra a[href]:not([tabindex="-1"])');
      firstExtra?.focus();
    }
    return;
  }

  document.querySelectorAll('.mk-menu-branch[open]').forEach((branch) => {
    if (!branch.contains(event.target)) branch.open = false;
  });

  const opener = event.target.closest('[data-mk-menu-open]');
  const closer = event.target.closest('[data-mk-menu-close]');
  const drawer = document.querySelector('[data-mk-menu]');
  if (!drawer || (!opener && !closer)) return;

  setMenuOpen(Boolean(opener));
});

document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape') return;

  const branch = event.target.closest('.mk-menu-branch[open]');
  if (branch) {
    branch.open = false;
    branch.querySelector('summary').focus();
  } else if (menuDrawer && !menuDrawer.hidden) {
    setMenuOpen(false);
  }
});
