// The one thing iOS 15 lacks that the drawings need: rounded rectangles on a canvas.
CanvasRenderingContext2D.prototype.roundRect ||= function (x, y, w, h, r = 0) {
  r = Math.min(r, w / 2, h / 2); this.moveTo(x + r, y); this.arcTo(x + w, y, x + w, y + h, r); this.arcTo(x + w, y + h, x, y + h, r); this.arcTo(x, y + h, x, y, r); this.arcTo(x, y, x + w, y, r); this.closePath();
};
