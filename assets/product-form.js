class FeaturedProduct extends HTMLElement {
  constructor() {
    super();
    this.onSubmit = this.onSubmit.bind(this);
    this.onVariantChange = this.onVariantChange.bind(this);
  }

  connectedCallback() {
    if (this.initialized) return;

    this.form = this.querySelector('form.fp__form');
    this.radios = Array.from(this.querySelectorAll('input[data-variant]'));
    this.can = this.querySelector('can-3d');
    this.addButton = this.querySelector('[data-fp-add]');
    this.buyButton = this.querySelector('[data-fp-buy-now]');
    this.status = this.querySelector('[data-fp-status]');
    this.priceEls = this.querySelectorAll('[data-fp-price]');
    this.compareEls = this.querySelectorAll('[data-fp-compare]');
    this.buttonPrices = this.querySelectorAll('[data-fp-button-price]');
    this.addedMessage = this.dataset.addedMessage || 'Added to bag';
    this.errorMessage = this.dataset.errorMessage || 'Something went wrong. Please try again.';

    if (this.form) this.form.addEventListener('submit', this.onSubmit);
    this.radios.forEach((radio) => radio.addEventListener('change', this.onVariantChange));
    this.setVariantState();
    this.initialized = true;
  }

  disconnectedCallback() {
    if (this.form) this.form.removeEventListener('submit', this.onSubmit);
    this.radios.forEach((radio) => radio.removeEventListener('change', this.onVariantChange));
    this.initialized = false;
  }

  onVariantChange(event) {
    if (!event.target.checked) return;
    this.updateVariant(event.target);
  }

  updateVariant(radio) {
    const price = radio.dataset.price || '';
    const compare = radio.dataset.compare || '';
    const image = radio.dataset.image || '';
    const url = radio.dataset.url || '';
    const available = radio.dataset.available === 'true';

    this.priceEls.forEach((element) => {
      element.textContent = price;
    });

    this.compareEls.forEach((element) => {
      if (compare) {
        element.textContent = compare;
        element.hidden = false;
      } else {
        element.hidden = true;
      }
    });

    this.buttonPrices.forEach((element) => {
      element.textContent = price;
    });

    if (this.addButton) this.addButton.disabled = !available;
    if (this.buyButton) this.buyButton.disabled = !available;

    if (image && this.can) {
      if (typeof this.can.setTexture === 'function') {
        this.can.setTexture(image);
      } else {
        this.can.dataset.texture = image;
      }
    }

    if (url && window.history && typeof window.history.replaceState === 'function') {
      window.history.replaceState({}, '', url);
    }
  }

  setVariantState() {
    const selected = this.radios.find((radio) => radio.checked);
    if (!selected) return;
    if (selected.dataset.available !== 'true') {
      if (this.addButton) this.addButton.disabled = true;
      if (this.buyButton) this.buyButton.disabled = true;
    }
  }

  async onSubmit(event) {
    if (!this.form) return;

    const submitter = event.submitter;
    if (submitter && submitter.hasAttribute('data-fp-buy-now')) {
      return;
    }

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

      if (this.status) this.status.textContent = this.addedMessage;

      const drawer = document.querySelector('cart-drawer');
      if (drawer && typeof drawer.open === 'function') {
        drawer.open();
      }
    } catch (error) {
      if (this.status) this.status.textContent = this.errorMessage;
    } finally {
      button.disabled = false;
      button.removeAttribute('aria-busy');
      this.setVariantState();
    }
  }
}

if (!customElements.get('featured-product')) {
  customElements.define('featured-product', FeaturedProduct);
}
