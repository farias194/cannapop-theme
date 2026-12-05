class WhyStory extends HTMLElement {
  constructor() {
    super();
    this.tick = this.tick.bind(this);
    this.onScroll = this.onScroll.bind(this);
    this.onResize = this.onResize.bind(this);
  }

  connectedCallback() {
    if (this.initialized) return;

    this.section = this.closest('.why') || this.parentElement;
    this.track = this.querySelector('[data-why-track]');
    this.panels = Array.from(this.querySelectorAll('[data-why-panel]'));
    this.dots = Array.from(this.querySelectorAll('[data-why-dot]'));
    this.chapterEl = this.querySelector('[data-why-chapter]');
    this.progressEl = this.querySelector('[data-why-progress]');
    this.introTitle = this.querySelector('.why-title');
    this.introSub = this.querySelector('.why-sub');
    this.designMode = this.section && this.section.dataset.designMode === 'true';
    this.reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (this.designMode || this.reduced || this.panels.length < 2) {
      if (this.section) this.section.classList.add('is-static');
      this.initialized = true;
      return;
    }

    if (!this.track) {
      if (this.section) this.section.classList.add('is-static');
      this.initialized = true;
      return;
    }

    this.classList.add('is-pinned');
    this.pos = 0;
    this.target = 0;
    this.progressValue = 0;
    this.frame = null;

    this.dots.forEach((dot, index) => {
      dot.addEventListener('click', () => this.goTo(index));
    });

    window.addEventListener('scroll', this.onScroll, { passive: true });
    window.addEventListener('resize', this.onResize);
    window.addEventListener('load', this.onResize);

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(this.onResize).catch(() => {});
    }

    this.measure();

    const initialProgress = this.progressAtScroll();
    this.progressValue = initialProgress;
    this.pos = this.positionFor(initialProgress);
    this.target = this.pos;
    this.paint();

    this.initialized = true;
  }

  disconnectedCallback() {
    window.removeEventListener('scroll', this.onScroll);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('load', this.onResize);
    if (this.frame !== null) {
      cancelAnimationFrame(this.frame);
      this.frame = null;
    }
    this.initialized = false;
  }

  measure() {
    if (!this.section) return;
    this.start = this.section.getBoundingClientRect().top + window.scrollY;
    this.travel = Math.max(1, this.section.offsetHeight - this.offsetHeight);
  }

  progressAtScroll() {
    if (!this.travel) return 0;
    return this.clamp((window.scrollY - this.start) / this.travel, 0, 1);
  }

  onScroll() {
    if (!this.initialized) return;
    this.progressValue = this.progressAtScroll();
    this.target = this.positionFor(this.progressValue);
    this.paint();

    if (this.frame === null) {
      this.frame = requestAnimationFrame(this.tick);
    }
  }

  onResize() {
    this.measure();
    this.onScroll();
  }

  tick() {
    const diff = this.target - this.pos;

    if (Math.abs(diff) < 0.001) {
      this.pos = this.target;
      this.paint();
      this.frame = null;
      return;
    }

    this.pos += diff * 0.16;
    this.paint();
    this.frame = requestAnimationFrame(this.tick);
  }

  positionFor(progress) {
    const count = this.panels.length;
    if (count < 2) return 0;

    const introHold = 0.2;
    if (progress <= introHold) return 0;

    const t = (progress - introHold) / (1 - introHold);
    const segment = 1 / (count - 1);
    const index = Math.min(count - 2, Math.floor(t / segment));
    const local = (t - index * segment) / segment;
    const hold = 0.35;

    if (local <= hold) return index;
    return index + this.easeOut((local - hold) / (1 - hold));
  }

  paint() {
    const activeIndex = Math.max(
      0,
      Math.min(this.panels.length - 1, Math.round(this.pos))
    );

    if (this.track) {
      this.track.style.transform = `translate3d(${(-this.pos * 100).toFixed(4)}vw, 0, 0)`;
    }

    this.panels.forEach((panel, index) => {
      const isActive = index === activeIndex;
      panel.classList.toggle('is-active', isActive);
      panel.setAttribute('aria-hidden', isActive ? 'false' : 'true');
      panel.inert = !isActive;
    });

    this.dots.forEach((dot, index) => {
      const isActive = index === activeIndex;
      dot.classList.toggle('is-active', isActive);
      if (isActive) {
        dot.setAttribute('aria-current', 'step');
      } else {
        dot.removeAttribute('aria-current');
      }
    });

    if (this.chapterEl) {
      const panel = this.panels[activeIndex];
      this.chapterEl.textContent = panel ? panel.dataset.chapter || '' : '';
    }

    if (this.progressEl) {
      this.progressEl.style.transform = `scaleX(${this.progressValue.toFixed(4)})`;
    }

    if (this.section) {
      const introProgress = this.clamp(this.progressValue / 0.2, 0, 1);
      const eased = this.easeOut(introProgress);
      const scale = this.lerp(0.34, 1, eased);
      const x = this.lerp(14, 0, eased);
      const y = this.lerp(-16, 0, eased);
      const subOpacity = this.clamp((this.progressValue - 0.12) / 0.06, 0, 1);

      this.section.style.setProperty('--why-intro-scale', scale.toFixed(4));
      this.section.style.setProperty('--why-intro-x', `${x.toFixed(2)}vw`);
      this.section.style.setProperty('--why-intro-y', `${y.toFixed(2)}vh`);
      this.section.style.setProperty('--why-sub-opacity', subOpacity.toFixed(3));
    }
  }

  goTo(index) {
    const count = this.panels.length;
    if (count < 2) return;

    this.measure();

    const introHold = 0.2;
    const progress =
      index <= 0
        ? 0.001
        : introHold + (index / (count - 1)) * (1 - introHold) + 0.001;
    const top = this.start + progress * this.travel;

    window.scrollTo({ top, behavior: 'smooth' });
  }

  clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  lerp(from, to, progress) {
    return from + (to - from) * progress;
  }

  easeOut(progress) {
    return progress < 0.5
      ? 4 * progress * progress * progress
      : 1 - Math.pow(-2 * progress + 2, 3) / 2;
  }
}

if (!customElements.get('why-story')) {
  customElements.define('why-story', WhyStory);
}
