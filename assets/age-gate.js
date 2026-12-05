class AgeGate extends HTMLElement {
  constructor() {
    super();
    this.onClick = this.onClick.bind(this);
    this.onKeydown = this.onKeydown.bind(this);
  }

  connectedCallback() {
    if (this.initialized) return;

    this.panel = this.querySelector('.age-gate__panel');
    this.accept = this.querySelector('[data-age-accept]');
    this.remember = this.dataset.remember === 'true';
    this.storageKey = this.dataset.storageKey || 'cannapop-age-verified';
    this.designMode = Boolean(window.Shopify && window.Shopify.designMode);

    let verified = false;
    try {
      verified = this.remember && window.localStorage.getItem(this.storageKey) === 'true';
    } catch (error) {
      verified = false;
    }

    if (this.designMode || verified) {
      this.hide(false);
      this.initialized = true;
      return;
    }

    document.body.classList.add('is-age-gate-locked');
    this.addEventListener('click', this.onClick);
    document.addEventListener('keydown', this.onKeydown);

    if (this.accept) {
      requestAnimationFrame(() => this.accept.focus());
    }

    this.initialized = true;
  }

  disconnectedCallback() {
    this.removeEventListener('click', this.onClick);
    document.removeEventListener('keydown', this.onKeydown);
    this.initialized = false;
  }

  onClick(event) {
    const accept = event.target.closest('[data-age-accept]');
    if (!accept) return;

    event.preventDefault();

    if (this.remember) {
      try {
        window.localStorage.setItem(this.storageKey, 'true');
      } catch (error) {
        // Storage can be unavailable in privacy modes; the gate still dismisses for this page.
      }
    }

    this.hide(true);

    const main = document.getElementById('MainContent');
    if (main) main.focus();
  }

  onKeydown(event) {
    if (this.hidden || !this.panel) return;

    if (event.key === 'Escape') {
      event.preventDefault();
      return;
    }

    if (event.key !== 'Tab') return;

    const focusable = Array.from(
      this.panel.querySelectorAll(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
      )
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

  hide(markVerified) {
    this.setAttribute('aria-hidden', 'true');
    this.hidden = true;
    if (this.panel) this.panel.inert = true;
    document.body.classList.remove('is-age-gate-locked');

    if (markVerified) {
      document.documentElement.classList.add('age-verified');
    }
  }
}

if (!customElements.get('age-gate')) {
  customElements.define('age-gate', AgeGate);
}
