// CPU displacement-map port of dashersw/liquid-glass-js Container.setupShader.
// See vendor/container.js and vendor/LICENSE. The browser composites the live backdrop.
export function glassMap() {
  const c = document.createElement("canvas"),
    n = (c.width = c.height = 128),
    ctx = c.getContext("2d")!,
    im = ctx.createImageData(n, n);
  for (let i = 0; i < n * n; i++) {
    const x = (i % n) - 63.5,
      y = Math.floor(i / n) - 63.5,
      dx = Math.max(0, Math.abs(x) - 46),
      dy = Math.max(0, Math.abs(y) - 46);
    const length = Math.hypot(dx, dy) || 1,
      d = Math.max(0, 18 - length);
    const edge = Math.exp(-d * 0.25),
      rim = Math.exp(-d * 0.85),
      warp = edge * 74 + rim * 50;
    im.data.set(
      [
        128 + ((Math.sign(x) * dx) / length) * warp,
        128 + ((Math.sign(y) * dy) / length) * warp,
        0,
        255,
      ],
      4 * i,
    );
  }
  ctx.putImageData(im, 0, 0);
  return c.toDataURL();
}
