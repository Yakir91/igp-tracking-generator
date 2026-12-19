/**
 * Esri's satellite tiles, without the grey "Map data not yet available" squares.
 * Some spots have no close-up photo at the highest zoom levels; asked with blankTile=false, Esri answers
 * "not found" there instead of the grey picture, and the tile is filled with the matching part of the closest
 * wider photo (up to 5 levels out), enlarged. A background image needs no canvas, so no CORS is involved.
 */
import L from 'leaflet';

const MAX_UP = 5;

export function satLayer(url: string, opts: L.TileLayerOptions): L.TileLayer {
  const Layer = L.TileLayer.extend({
    createTile(coords: L.Coords, done: L.DoneCallback) {
      const el = document.createElement('div');
      const size = (this as L.TileLayer).getTileSize();
      el.style.width = size.x + 'px';
      el.style.height = size.y + 'px';
      el.style.backgroundRepeat = 'no-repeat';
      const tryUp = (up: number) => {
        if (up > MAX_UP || coords.z - up < 0) return done(new Error('no imagery here'), el);
        const n = 1 << up, x = coords.x >> up, y = coords.y >> up;
        const src = L.Util.template(url, { z: coords.z - up, x, y }) + '?blankTile=false';
        const img = new Image();
        img.onload = () => {
          el.style.backgroundImage = `url("${src}")`;
          el.style.backgroundSize = `${size.x * n}px ${size.y * n}px`;
          el.style.backgroundPosition = `-${(coords.x - (x << up)) * size.x}px -${(coords.y - (y << up)) * size.y}px`;
          done(undefined, el);
        };
        img.onerror = () => tryUp(up + 1);
        img.src = src;
      };
      tryUp(0);
      return el;
    },
  });
  return new (Layer as unknown as new (u: string, o: L.TileLayerOptions) => L.TileLayer)(url, opts);
}
