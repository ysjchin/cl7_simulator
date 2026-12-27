// Two things early versions of iOS 15 lack: rounded rectangles on a canvas, and counting an array from its end.
Array.prototype.at ||= function (i) { return this[i < 0 ? this.length + i : i]; };
CanvasRenderingContext2D.prototype.roundRect ||= function (x, y, w, h, r = 0) {
  r = Math.min(r, w / 2, h / 2); this.moveTo(x + r, y); this.arcTo(x + w, y, x + w, y + h, r); this.arcTo(x + w, y + h, x, y + h, r); this.arcTo(x, y + h, x, y, r); this.arcTo(x, y, x + w, y, r); this.closePath();
};
