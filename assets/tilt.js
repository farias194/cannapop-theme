class TiltImage extends HTMLElement {
  connectedCallback() {
    if (window.Shopify && window.Shopify.designMode) return;
    if (document.documentElement.dataset.animations === 'false') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;

    this.image = this.querySelector('.shot__bottle');
    if (!this.image) return;

    this.onPointerMove = this.onPointerMove.bind(this);
    this.onPointerLeave = this.onPointerLeave.bind(this);
    this.addEventListener('pointermove', this.onPointerMove);
    this.addEventListener('pointerleave', this.onPointerLeave);
    this.initialized = true;
  }

  onPointerMove(event) {
    const rect = this.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width - 0.5;
    const y = (event.clientY - rect.top) / rect.height - 0.5;
    this.style.setProperty('--ry', `${x * 14}deg`);
    this.style.setProperty('--rx', `${-y * 10}deg`);
  }

  onPointerLeave() {
    this.style.setProperty('--ry', '0deg');
    this.style.setProperty('--rx', '0deg');
  }

  disconnectedCallback() {
    this.removeEventListener('pointermove', this.onPointerMove);
    this.removeEventListener('pointerleave', this.onPointerLeave);
    this.initialized = false;
  }
}

if (!customElements.get('tilt-image')) {
  customElements.define('tilt-image', TiltImage);
}
