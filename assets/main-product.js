class MainProduct extends HTMLElement {
  constructor() {
    super();
    this.onSubmit = this.onSubmit.bind(this);
    this.onVariantChange = this.onVariantChange.bind(this);
    this.onThumbClick = this.onThumbClick.bind(this);
  }

  connectedCallback() {
    if (this.initialized) return;

    this.form = this.querySelector('form.main-product__form');
    this.select = this.querySelector('[data-main-variant]');
    this.priceEl = this.querySelector('[data-main-price]');
    this.compareEl = this.querySelector('[data-main-compare]');
    this.availabilityEl = this.querySelector('[data-main-availability]');
    this.addButton = this.querySelector('[data-main-add]');
    this.buyButton = this.querySelector('button[name="return_to"]');
    this.status = this.querySelector('[data-main-status]');
    this.image = this.querySelector('[data-main-image]');
    this.thumbs = Array.from(this.querySelectorAll('[data-main-thumb]'));
    this.addedMessage = this.dataset.addedMessage || 'Added to bag';
    this.errorMessage = this.dataset.errorMessage || 'Something went wrong. Please try again.';
    this.inStockMessage = this.dataset.inStock || 'In stock';
    this.soldOutMessage = this.dataset.soldOut || 'Sold out';

    if (this.form) this.form.addEventListener('submit', this.onSubmit);
    if (this.select) this.select.addEventListener('change', this.onVariantChange);
    this.thumbs.forEach((thumb) => thumb.addEventListener('click', this.onThumbClick));
    this.initialized = true;
  }

  disconnectedCallback() {
    if (this.form) this.form.removeEventListener('submit', this.onSubmit);
    if (this.select) this.select.removeEventListener('change', this.onVariantChange);
    this.thumbs.forEach((thumb) => thumb.removeEventListener('click', this.onThumbClick));
    this.initialized = false;
  }

  onVariantChange() {
    const option = this.select.options[this.select.selectedIndex];
    if (!option) return;

    if (this.priceEl) this.priceEl.textContent = option.dataset.price || '';
    if (this.compareEl) {
      const compare = option.dataset.compare || '';
      this.compareEl.textContent = compare;
      this.compareEl.hidden = !compare;
    }

    const available = option.dataset.available === 'true';
    if (this.addButton) this.addButton.disabled = !available;
    if (this.buyButton) this.buyButton.disabled = !available;
    if (this.availabilityEl) {
      this.availabilityEl.textContent = available ? this.inStockMessage : this.soldOutMessage;
    }

    if (option.dataset.image && this.image) {
      this.image.src = option.dataset.image;
      this.image.srcset = option.dataset.image;
      if (option.dataset.alt) this.image.alt = option.dataset.alt;
    }

    if (option.dataset.url) {
      window.history.replaceState({}, '', option.dataset.url);
    }
  }

  onThumbClick(event) {
    const thumb = event.currentTarget;
    if (!this.image) return;

    this.image.src = thumb.dataset.src;
    this.image.srcset = thumb.dataset.srcset || '';
    if (thumb.dataset.alt) this.image.alt = thumb.dataset.alt;

    this.thumbs.forEach((item) => item.classList.toggle('is-active', item === thumb));
  }

  async onSubmit(event) {
    if (!this.form) return;

    const submitter = event.submitter;
    if (submitter && submitter.name === 'return_to') return;

    event.preventDefault();

    const button = submitter || this.addButton;
    if (!button || button.disabled) return;

    if (this.status) this.status.textContent = '';
    button.disabled = true;
    button.setAttribute('aria-busy', 'true');

    try {
      const root = window.Shopify && window.Shopify.routes ? window.Shopify.routes.root : '/';
      const response = await fetch(`${root}cart/add.js`, {
        method: 'POST',
        body: new FormData(this.form),
        headers: { Accept: 'application/json' }
      });

      const data = await response.json().catch(() => null);
      if (!response.ok) throw new Error((data && data.description) || this.errorMessage);

      let itemCount = null;
      try {
        const cartResponse = await fetch(`${root}cart.js`, { headers: { Accept: 'application/json' } });
        if (cartResponse.ok) itemCount = (await cartResponse.json()).item_count;
      } catch (error) {
        itemCount = null;
      }

      if (typeof itemCount === 'number') {
        document.dispatchEvent(new CustomEvent('cart:updated', {
          detail: { item_count: itemCount, message: this.addedMessage }
        }));
      }

      if (this.status) this.status.textContent = this.addedMessage;

      const drawer = document.querySelector('cart-drawer');
      if (drawer && typeof drawer.open === 'function') drawer.open();
    } catch (error) {
      if (this.status) this.status.textContent = this.errorMessage;
    } finally {
      button.disabled = false;
      button.removeAttribute('aria-busy');
    }
  }
}

if (!customElements.get('main-product')) {
  customElements.define('main-product', MainProduct);
}
