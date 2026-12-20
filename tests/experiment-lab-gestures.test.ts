/** @vitest-environment happy-dom */
import { afterEach, expect, it, vi } from 'vitest';
import { mountConstructionLab } from '../src/game/constructionLab/ui';

const width = 362, height = 500;
let dispose: (() => void) | undefined;
afterEach(() => { dispose?.(); vi.restoreAllMocks(); document.body.replaceChildren(); });

function crossStitch() {
  vi.spyOn(window, 'matchMedia').mockReturnValue({ matches: true } as MediaQueryList);
  const host = document.createElement('div');
  document.body.append(host);
  const rect = new DOMRect(0, 0, width, height);
  const getRect = Element.prototype.getBoundingClientRect;
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    return this.matches('.board-wrap, .lab-board') ? rect : getRect.call(this);
  });
  dispose = mountConstructionLab(host, () => {}, () => {}, () => {});
  host.querySelector<HTMLButtonElement>('[data-lab-id="construction-cross-stitch"]')!.click();
  const svg = host.querySelector<SVGSVGElement>('.lab-board')!;
  const view = () => svg.getAttribute('viewBox')!.split(' ').map(Number);
  const world = (x: number, y: number) => {
    const [left, top, w, h] = view();
    return { x: left + x / width * w, y: top + y / height * h };
  };
  Object.defineProperties(svg, {
    getScreenCTM: { value: () => ({ inverse: () => ({}) }) },
    createSVGPoint: { value: () => ({ x: 0, y: 0, matrixTransform() { return world(this.x, this.y); } }) },
  });
  const event = (type: string, id: number, x: number, y = 250) =>
    svg.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: id, pointerType: 'touch', clientX: x, clientY: y }));
  const pinch = () => {
    event('pointerdown', 1, 110); event('pointerdown', 2, 210);
    event('pointermove', 1, 85); event('pointermove', 2, 235);
  };
  return { host, view, world, event, pinch };
}

it('holds the midpoint during zoom and follows two fingers moving together', () => {
  const { view, world, event, pinch } = crossStitch();
  const anchor = world(160, 250);
  const before = view()[2];
  pinch();
  expect(view()[2]).toBeCloseTo(before / 1.5);
  expect(world(160, 250).x).toBeCloseTo(anchor.x);
  expect(world(160, 250).y).toBeCloseTo(anchor.y);
  event('pointermove', 1, 97, 260); event('pointermove', 2, 247, 260);
  expect(view()[2]).toBeCloseTo(before / 1.5);
  expect(world(172, 260).x).toBeCloseTo(anchor.x);
  expect(world(172, 260).y).toBeCloseTo(anchor.y);
});

it.each([[1, 'pointerup'], [2, 'pointerup'], [1, 'pointercancel'], [2, 'pointercancel']] as const)(
  'pans by only one pixel after finger %i ends with %s', (ended, type) => {
    const { host, view, event, pinch } = crossStitch();
    pinch();
    const survivor = ended === 1 ? 2 : 1;
    const remainingX = survivor === 1 ? 85 : 235;
    const before = view();
    event(type, ended, ended === 1 ? 85 : 235);
    expect(view()).toEqual(before);
    event('pointermove', survivor, remainingX + 1);
    const after = view();
    expect((before[0] - after[0]) * width / after[2]).toBeCloseTo(1);
    expect(after.slice(1)).toEqual(before.slice(1));
    event('pointerup', survivor, remainingX + 1);
    expect(host.querySelectorAll('[data-lab-arrow]')).toHaveLength(9);
    expect(host.querySelector('.hearts')?.getAttribute('aria-label')).toBe('3 of 3 hearts remaining');
  }
);
