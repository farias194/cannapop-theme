class HeaderNav extends HTMLElement {
  constructor() {
    super();
    this.menuOpen = false;
    this.initialized = false;
    this.lastFocus = null;
    this.onKeydown = this.onKeydown.bind(this);
    this.onCartUpdated = this.onCartUpdated.bind(this);
    this.onBagClick = this.onBagClick.bind(this);
    this.onMenuLinkClick = this.onMenuLinkClick.bind(this);
    this.onMediaChange = this.onMediaChange.bind(this);
  }

  connectedCallback() {
    if (this.initialized) return;

    this.bag = this.querySelector('[data-cart-drawer-toggle]');
    this.menuToggle = this.querySelector('[data-menu-toggle]');
    this.drawer = this.querySelector('[data-menu-drawer]');
    this.menuClose = this.querySelector('[data-menu-close]');
    this.counts = this.querySelectorAll('[data-cart-count]');
    this.bagLabel = this.dataset.cartLabel || '';
    this.media = window.matchMedia('(min-width: 900px)');

    if (this.bag) {
      this.bag.addEventListener('click', this.onBagClick);
    }
    document.addEventListener('cart:updated', this.onCartUpdated);
    document.addEventListener('keydown', this.onKeydown);
    this.media.addEventListener('change', this.onMediaChange);

    if (this.menuToggle && this.drawer && this.menuClose) {
      this.menuToggle.addEventListener('click', () => this.openMenu(this.menuToggle));
      this.menuClose.addEventListener('click', () => this.closeMenu());
      this.drawer.querySelectorAll('a[href]').forEach((link) => {
        link.addEventListener('click', this.onMenuLinkClick);
      });
      this.drawer.inert = true;
      this.drawer.setAttribute('aria-hidden', 'true');
    }

    this.initialized = true;
  }

  disconnectedCallback() {
    if (this.bag) this.bag.removeEventListener('click', this.onBagClick);
    document.removeEventListener('cart:updated', this.onCartUpdated);
    document.removeEventListener('keydown', this.onKeydown);
    if (this.media) this.media.removeEventListener('change', this.onMediaChange);
    this.closeMenu(false);
    this.initialized = false;
  }

  openMenu(trigger = document.activeElement) {
    if (!this.drawer || !this.menuToggle) return;

    this.lastFocus = trigger;
    this.menuOpen = true;
    this.classList.add('is-menu-open');
    document.body.classList.add('is-menu-locked');
    this.drawer.inert = false;
    this.drawer.setAttribute('aria-hidden', 'false');
    this.menuToggle.setAttribute('aria-expanded', 'true');

    requestAnimationFrame(() => {
      this.menuClose.focus();
    });
  }

  closeMenu(restoreFocus = true) {
    if (!this.drawer) return;

    this.menuOpen = false;
    this.classList.remove('is-menu-open');
    document.body.classList.remove('is-menu-locked');
    this.drawer.inert = true;
    this.drawer.setAttribute('aria-hidden', 'true');
    if (this.menuToggle) this.menuToggle.setAttribute('aria-expanded', 'false');

    if (restoreFocus && this.lastFocus && document.contains(this.lastFocus)) {
      this.lastFocus.focus();
    }
  }

  onKeydown(event) {
    if (!this.menuOpen) return;

    if (event.key === 'Escape') {
      event.preventDefault();
      this.closeMenu();
      return;
    }

    if (event.key !== 'Tab') return;

    const focusable = Array.from(
      this.drawer.querySelectorAll('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])')
    ).filter((element) => element.getClientRects().length > 0);

    if (!focusable.length) {
      event.preventDefault();
      return;
    }

    const first = focusable[0];
    const last = focusable[focusable.length - 1];

    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  onMenuLinkClick(event) {
    const link = event.currentTarget;
    if (link.getAttribute('href') === '#') {
      event.preventDefault();
      return;
    }
    this.closeMenu(false);
  }

  onMediaChange(event) {
    if (event.matches && this.menuOpen) {
      this.closeMenu(false);
    }
  }

  onBagClick(event) {
    const drawer = document.querySelector('cart-drawer');
    if (drawer && typeof drawer.open === 'function') {
      event.preventDefault();
      drawer.open();
    }
  }

  onCartUpdated(event) {
    const count = event.detail && event.detail.item_count;
    if (typeof count !== 'number') return;

    this.counts.forEach((counter) => {
      counter.textContent = String(count);
    });

    if (this.bag) {
      this.bag.setAttribute('aria-label', `${this.bagLabel} (${count})`);
    }
  }
}

if (!customElements.get('header-nav')) {
  customElements.define('header-nav', HeaderNav);
}
