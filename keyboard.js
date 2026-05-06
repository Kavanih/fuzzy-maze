// keyboard.js
export class KeyboardManager {
  constructor() {
    this.activeKeys = new Set();
    this.bindings = new Map();

    this.handleKeyDown = this.handleKeyDown.bind(this);
    this.handleKeyUp = this.handleKeyUp.bind(this);

    window.addEventListener("keydown", this.handleKeyDown);
    window.addEventListener("keyup", this.handleKeyUp);
    window.addEventListener("blur", this.reset);
  }

  normalizeKey(key) {
    return key.toLowerCase();
  }

  parseCombo(combo) {
    return combo.toLowerCase().replace(/\s/g, "").split("+").sort().join("+");
  }

  handleKeyDown(e) {
    const key = this.normalizeKey(e.key);
    this.activeKeys.add(key);
    this.runBindings(e, "down");
  }

  handleKeyUp(e) {
    const key = this.normalizeKey(e.key);
    this.activeKeys.delete(key);
    this.runBindings(e, "up");
  }

  reset = () => {
    this.activeKeys.clear();
  };

  getCurrentCombo() {
    return [...this.activeKeys].sort().join("+");
  }

  runBindings(event, type) {
    const combo = this.getCurrentCombo();

    const binding = this.bindings.get(combo);
    if (!binding) return;

    if (type === "down" && binding.onDown) {
      binding.onDown(event);
    }

    if (type === "up" && binding.onUp) {
      binding.onUp(event);
    }
  }

  bind(combo, { onDown, onUp }) {
    const normalized = this.parseCombo(combo);

    this.bindings.set(normalized, { onDown, onUp });

    return () => this.bindings.delete(normalized); // cleanup
  }

  destroy() {
    window.removeEventListener("keydown", this.handleKeyDown);
    window.removeEventListener("keyup", this.handleKeyUp);
    window.removeEventListener("blur", this.reset);
  }
}
