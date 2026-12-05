class RevealGroup extends HTMLElement {
  connectedCallback() {
    if (window.Shopify && window.Shopify.designMode) return;
    if (document.documentElement.dataset.reveal === 'false') return;
    if (document.documentElement.dataset.animations === 'false') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    // Theme blocks are wrapped in .shopify-block by the theme editor.
    const items = Array.from(
      this.querySelectorAll(
        ':scope > .block-heading, :scope > .shopify-block > .block-heading, ' +
          ':scope > .block-text, :scope > .shopify-block > .block-text, ' +
          ':scope > .button, :scope > .shopify-block > .button, ' +
          ':scope > .spec-bar, :scope > .shopify-block > .spec-bar, [data-reveal-target]'
      )
    );

    if (!items.length) return;

    items.forEach((item, index) => {
      item.setAttribute('data-reveal', '');
      item.style.setProperty('--reveal-delay', `${Math.min(index * 55, 330)}ms`);
    });

    if (!('IntersectionObserver' in window)) {
      items.forEach((item) => item.classList.add('is-revealed'));
      return;
    }

    this.observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add('is-revealed');
          this.observer.unobserve(entry.target);
        });
      },
      { threshold: 0.12 }
    );

    items.forEach((item) => this.observer.observe(item));
  }

  disconnectedCallback() {
    if (this.observer) this.observer.disconnect();
  }
}

if (!customElements.get('reveal-group')) {
  customElements.define('reveal-group', RevealGroup);
}
