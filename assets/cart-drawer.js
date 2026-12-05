class CartDrawer extends HTMLElement {
  constructor() {
    super();
    this.isOpen = false;
    this.initialized = false;
    this.loading = false;
    this.lastFocus = null;
    this.toastTimer = 0;
    this.onClick = this.onClick.bind(this);
    this.onKeydown = this.onKeydown.bind(this);
    this.onCartUpdated = this.onCartUpdated.bind(this);
  }

  connectedCallback() {
    if (this.initialized) return;

    this.panel = this.querySelector('.cart-drawer__panel');
    this.body = this.querySelector('[data-cart-drawer-body]');
    this.footer = this.querySelector('[data-cart-drawer-footer]');
    this.countEls = this.querySelectorAll('[data-cart-drawer-count]');
    this.closeButton = this.querySelector('.cart-drawer__close');
    this.toast = this.querySelector('[data-cart-toast]');
    this.sectionId = this.dataset.sectionId || 'cart-drawer';
    this.removedMessage = this.dataset.removedMessage || 'Removed from bag';
    this.updatedMessage = this.dataset.updatedMessage || 'Bag updated';
    this.errorMessage = this.dataset.errorMessage || 'Something went wrong. Please try again.';

    if (this.panel) {
      this.panel.inert = true;
      this.panel.setAttribute('aria-hidden', 'true');
    }

    this.addEventListener('click', this.onClick);
    document.addEventListener('keydown', this.onKeydown);
    document.addEventListener('cart:updated', this.onCartUpdated);
    this.initialized = true;
  }

  disconnectedCallback() {
    this.removeEventListener('click', this.onClick);
    document.removeEventListener('keydown', this.onKeydown);
    document.removeEventListener('cart:updated', this.onCartUpdated);
    clearTimeout(this.toastTimer);
    this.initialized = false;
  }

  open() {
    if (!this.panel) return;

    if (this.isOpen) {
      this.refresh();
      return;
    }

    this.lastFocus = document.activeElement;
    this.isOpen = true;
    this.classList.add('is-open');
    this.panel.inert = false;
    this.panel.setAttribute('aria-hidden', 'false');
    document.body.classList.add('is-cart-locked');

    requestAnimationFrame(() => {
      if (this.closeButton) this.closeButton.focus();
    });

    this.refresh();
  }

  close() {
    if (!this.isOpen) return;

    this.isOpen = false;
    this.classList.remove('is-open');
    if (this.panel) {
      this.panel.inert = true;
      this.panel.setAttribute('aria-hidden', 'true');
    }
    document.body.classList.remove('is-cart-locked');

    if (this.lastFocus && document.contains(this.lastFocus)) {
      this.lastFocus.focus();
    }
  }

  onClick(event) {
    const closeControl = event.target.closest('[data-cart-close]');
    if (closeControl) {
      event.preventDefault();
      this.close();
      return;
    }

    const control = event.target.closest('[data-cart-increase], [data-cart-decrease], [data-cart-remove]');
    if (!control) return;

    event.preventDefault();

    const item = control.closest('[data-cart-item]');
    const key = control.dataset.key || (item && item.dataset.key);
    if (!key) return;

    const current = Number(item && item.dataset.quantity ? item.dataset.quantity : 0);
    let next = current;

    if (control.hasAttribute('data-cart-increase')) {
      next = current + 1;
    } else if (control.hasAttribute('data-cart-decrease')) {
      next = Math.max(0, current - 1);
    } else {
      next = 0;
    }

    if (next === current) return;
    this.changeItem(control, key, next);
  }

  onKeydown(event) {
    if (!this.isOpen || !this.panel) return;

    if (event.key === 'Escape') {
      event.preventDefault();
      this.close();
      return;
    }

    if (event.key !== 'Tab') return;

    const focusable = Array.from(
      this.panel.querySelectorAll(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
      )
    ).filter((element) => element.getClientRects().length > 0 && !element.closest('[inert]'));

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

  onCartUpdated(event) {
    const detail = event.detail || {};

    if (typeof detail.item_count === 'number') {
      this.countEls.forEach((count) => {
        count.textContent = String(detail.item_count);
      });
    }

    if (detail.message) {
      this.showToast(detail.message);
    }
  }

  async changeItem(control, key, quantity) {
    control.disabled = true;

    try {
      const root = window.Shopify && window.Shopify.routes ? window.Shopify.routes.root : '/';
      const response = await fetch(`${root}cart/change.js`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json'
        },
        body: JSON.stringify({ id: key, quantity })
      });

      const cart = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error((cart && cart.description) || this.errorMessage);
      }

      const message = quantity === 0 ? this.removedMessage : this.updatedMessage;
      document.dispatchEvent(
        new CustomEvent('cart:updated', {
          detail: { item_count: cart.item_count, message }
        })
      );

      await this.refresh();
    } catch (error) {
      this.showToast(this.errorMessage);
      control.disabled = false;
    }
  }

  async refresh() {
    if (this.loading || !this.body || !this.footer) return;

    this.loading = true;
    this.panel.setAttribute('aria-busy', 'true');

    try {
      const root = window.Shopify && window.Shopify.routes ? window.Shopify.routes.root : '/';
      const glue = root.includes('?') ? '&' : '?';
      const response = await fetch(`${root}${glue}sections=${encodeURIComponent(this.sectionId)}`, {
        headers: { Accept: 'application/json' }
      });

      if (!response.ok) throw new Error(this.errorMessage);

      const data = await response.json();
      const html = data[this.sectionId] || data['cart-drawer'];
      if (!html) throw new Error(this.errorMessage);

      const parsed = new DOMParser().parseFromString(html, 'text/html');
      const newDrawer = parsed.querySelector('cart-drawer');
      if (!newDrawer) throw new Error(this.errorMessage);

      const newBody = newDrawer.querySelector('[data-cart-drawer-body]');
      const newFooter = newDrawer.querySelector('[data-cart-drawer-footer]');
      const newCount = newDrawer.querySelector('[data-cart-drawer-count]');

      if (newBody) this.body.innerHTML = newBody.innerHTML;
      if (newFooter) this.footer.innerHTML = newFooter.innerHTML;
      if (newCount) {
        this.countEls.forEach((count) => {
          count.textContent = newCount.textContent.trim();
        });
      }
    } catch (error) {
      this.showToast(this.errorMessage);
    } finally {
      this.loading = false;
      this.panel.removeAttribute('aria-busy');
    }
  }

  showToast(message) {
    if (!this.toast || !message) return;

    this.toast.textContent = message;
    this.toast.hidden = false;
    requestAnimationFrame(() => {
      this.toast.classList.add('is-visible');
    });

    clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => {
      this.toast.classList.remove('is-visible');
      window.setTimeout(() => {
        if (!this.toast.classList.contains('is-visible')) this.toast.hidden = true;
      }, 250);
    }, 3200);
  }
}

if (!customElements.get('cart-drawer')) {
  customElements.define('cart-drawer', CartDrawer);
}
