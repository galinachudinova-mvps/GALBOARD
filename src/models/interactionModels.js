export class PointerDrag {
  constructor() {
    this.active = false;
    this.last = { x: 0, y: 0 };
  }

  start(point) {
    this.active = true;
    this.last = point;
  }

  move(point) {
    if (!this.active) return null;

    const delta = {
      dx: point.x - this.last.x,
      dy: point.y - this.last.y,
    };

    this.last = point;
    return delta;
  }

  stop() {
    this.active = false;
  }
}

export class RealtimeNodeDrag {
  constructor() {
    this.active = false;
    this.pointerId = null;
    this.startPoint = { x: 0, y: 0 };
    this.delta = { dx: 0, dy: 0 };
    this.items = [];
    this.previousBodyUserSelect = "";
  }

  start({ pointerId, point, items }) {
    this.active = true;
    this.pointerId = pointerId;
    this.startPoint = point;
    this.delta = { dx: 0, dy: 0 };
    this.items = items;
    this.previousBodyUserSelect = document.body.style.userSelect;
    document.body.style.userSelect = "none";

    this.items.forEach((item) => {
      item.element.style.willChange = "transform";
      item.element.style.zIndex = "2";
    });
  }

  move(pointerId, point) {
    if (!this.active || pointerId !== this.pointerId) return false;

    this.delta = {
      dx: point.x - this.startPoint.x,
      dy: point.y - this.startPoint.y,
    };

    this.items.forEach((item) => {
      item.element.style.transform = this.transformFor(
        item.x + this.delta.dx / (item.zoom ?? 1),
        item.y + this.delta.dy / (item.zoom ?? 1),
        item.scale
      );
    });

    return true;
  }

  stop(pointerId) {
    if (!this.active || pointerId !== this.pointerId) return null;

    const result = {
      ids: this.items.map((item) => item.id),
      dx: this.delta.dx,
      dy: this.delta.dy,
    };

    this.items.forEach((item) => {
      item.element.style.willChange = "";
      item.element.style.zIndex = "";
    });

    document.body.style.userSelect = this.previousBodyUserSelect;
    this.active = false;
    this.pointerId = null;
    this.items = [];

    return result;
  }

  cancel() {
    if (!this.active) return null;
    return this.stop(this.pointerId);
  }

  transformFor(x, y, scale = 1) {
    return `translate3d(${x}px, ${y}px, 0) scale(${scale})`;
  }
}

export class RealtimeNodeScale {
  constructor() {
    this.active = false;
    this.pointerId = null;
    this.startPoint = { x: 0, y: 0 };
    this.scaleFactor = 1;
    this.items = [];
    this.previousBodyUserSelect = "";
  }

  start({ pointerId, point, items }) {
    this.active = true;
    this.pointerId = pointerId;
    this.startPoint = point;
    this.scaleFactor = 1;
    this.items = items;
    this.previousBodyUserSelect = document.body.style.userSelect;
    document.body.style.userSelect = "none";

    this.items.forEach((item) => {
      item.element.style.willChange = "transform";
      item.element.style.zIndex = "3";
    });
  }

  move(pointerId, point) {
    if (!this.active || pointerId !== this.pointerId) return false;

    const dx = point.x - this.startPoint.x;
    const dy = point.y - this.startPoint.y;
    const mainItem = this.items[0];

    if (!mainItem) return false;

    this.scaleFactor = Math.max(
      0.2,
      Math.max(
        (mainItem.width + dx) / mainItem.width,
        (mainItem.height + dy) / mainItem.height
      )
    );

    this.items.forEach((item) => {
      const scale = Math.min(4, Math.max(0.2, item.scale * this.scaleFactor));
      item.element.style.transform = this.transformFor(item.x, item.y, scale);
    });

    return true;
  }

  stop(pointerId) {
    if (!this.active || pointerId !== this.pointerId) return null;

    const result = {
      ids: this.items.map((item) => item.id),
      scaleFactor: this.scaleFactor,
    };

    this.items.forEach((item) => {
      item.element.style.willChange = "";
      item.element.style.zIndex = "";
    });

    document.body.style.userSelect = this.previousBodyUserSelect;
    this.active = false;
    this.pointerId = null;
    this.items = [];

    return result;
  }

  cancel() {
    if (!this.active) return null;
    return this.stop(this.pointerId);
  }

  transformFor(x, y, scale) {
    return `translate3d(${x}px, ${y}px, 0) scale(${scale})`;
  }
}
