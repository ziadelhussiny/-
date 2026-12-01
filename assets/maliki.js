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
