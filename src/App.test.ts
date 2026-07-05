import { describe, expect, it } from 'vitest';
import { createMockWorld } from './mock/story';
import {
  buildBookPages,
  clampBookSheet,
  createInitialLiveWorld,
  nextWorldAfterApiFailure,
  publicViewModes,
  routeViewMode,
  screenBookTilt,
  sheetDepth,
} from './App';

describe('screen book pagination', () => {
  it('splits hackathon state into ASCII UI book pages that can auto flip', () => {
    const world = createMockWorld();
    const pages = buildBookPages(world, 92);

    expect(pages.length).toBeGreaterThan(1);
    expect(pages[0]).toMatchObject({
      kind: 'ascii',
      lines: expect.arrayContaining([expect.stringContaining('ECHOLOG HACKATHON')]),
    });
    expect(pages.some((page) => page.lines.join('\n').includes('[TEAM]'))).toBe(true);
    expect(pages.every((page) => page.lines.every((line) => line.length <= 92))).toBe(true);
  });

  it('clamps free page turning by physical sheet count', () => {
    expect(clampBookSheet(-2, 5)).toBe(0);
    expect(clampBookSheet(3, 5)).toBe(3);
    expect(clampBookSheet(9, 5)).toBe(5);
  });

  it('keeps the current spread highest in the sheet stack', () => {
    expect(sheetDepth(3, 3)).toBe(0);
    expect(sheetDepth(2, 3)).toBe(-0.55);
    expect(sheetDepth(4, 3)).toBe(-0.55);
  });

  it('matches liunianzhi pointer tilt math', () => {
    expect(screenBookTilt(500, 500, 1000, 1000)).toEqual({ tiltX: 8, tiltY: 0 });
    expect(screenBookTilt(1000, 0, 1000, 1000)).toEqual({ tiltX: 13, tiltY: 7 });
  });

  it('does not advance mock story state when live world polling fails', () => {
    const world = createInitialLiveWorld();
    const next = nextWorldAfterApiFailure(world);

    expect(next).toBe(world);
    expect(next.ideas).toEqual([]);
    expect(next.events).toEqual([]);
    expect(next.nowTick).toBe(0);
  });

  it('keeps admin off audience controls and only exposes it through a route', () => {
    expect(publicViewModes()).toEqual(['phone', 'screen', 'card']);
    expect(publicViewModes()).not.toContain('admin');
    expect(routeViewMode('/admin', '', null)).toBe('admin');
    expect(routeViewMode('/', '#/admin', null)).toBe('admin');
    expect(routeViewMode('/', '', 'admin')).toBe('phone');
  });
});
