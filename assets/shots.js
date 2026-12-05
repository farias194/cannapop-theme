class ShotsGrid extends HTMLElement {
  connectedCallback() {
    if (this.initialized) return;

    this.forms = Array.from(this.querySelectorAll('.shot__form'));
    this.addedMessage = this.dataset.addedMessage || 'Added to cart';
    this.errorMessage = this.dataset.errorMessage || 'Something went wrong. Please try again.';
    this.onSubmit = this.onSubmit.bind(this);

    this.forms.forEach((form) => form.addEventListener('submit', this.onSubmit));
    this.initialized = true;
  }

  disconnectedCallback() {
    this.forms.forEach((form) => form.removeEventListener('submit', this.onSubmit));
    this.initialized = false;
  }

  async onSubmit(event) {
    event.preventDefault();

    const form = event.currentTarget;
    if (form.dataset.loading === 'true') return;

    const button = form.querySelector('[data-shot-button]');
    const card = form.closest('.shot');
    const status = card ? card.querySelector('[data-shot-status]') : null;

    form.dataset.loading = 'true';
    if (button) {
      button.disabled = true;
      button.setAttribute('aria-busy', 'true');
    }
    if (status) status.textContent = '';

    try {
      const root = window.Shopify && window.Shopify.routes ? window.Shopify.routes.root : '/';
      const response = await fetch(`${root}cart/add.js`, {
        method: 'POST',
        body: new FormData(form),
        headers: { Accept: 'application/json' }
      });

      const data = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error((data && data.description) || this.errorMessage);
      }

      let itemCount = null;
      try {
        const cartResponse = await fetch(`${root}cart.js`, {
          headers: { Accept: 'application/json' }
        });
        if (cartResponse.ok) {
          const cart = await cartResponse.json();
          itemCount = cart.item_count;
        }
      } catch (error) {
        itemCount = null;
      }

      if (typeof itemCount === 'number') {
        document.dispatchEvent(
          new CustomEvent('cart:updated', {
            detail: { item_count: itemCount, message: this.addedMessage }
          })
        );
      }

      if (status) status.textContent = this.addedMessage;

      const drawer = document.querySelector('cart-drawer');
      if (drawer && typeof drawer.open === 'function') {
        drawer.open();
      }
    } catch (error) {
      if (status) status.textContent = this.errorMessage;
    } finally {
      form.dataset.loading = 'false';
      if (button) {
        button.disabled = false;
        button.removeAttribute('aria-busy');
      }
    }
  }
}

if (!customElements.get('shots-grid')) {
  customElements.define('shots-grid', ShotsGrid);
}
