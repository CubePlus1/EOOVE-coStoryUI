import { describe, expect, it } from 'vitest';
import { createMockWorld } from './mock/story';
import { buildBookPages, clampBookSheet, screenBookTilt, sheetDepth } from './App';

describe('screen book pagination', () => {
  it('splits repair stories into book pages that can auto flip', () => {
    const story = createMockWorld();
    const pages = buildBookPages(story.stories, story.rules, 92);

    expect(pages.length).toBeGreaterThan(1);
    expect(pages[0]).toMatchObject({
      kind: 'title',
      lines: expect.arrayContaining([expect.stringContaining('修复报告')]),
    });
    expect(pages.some((page) => page.kind === 'rule')).toBe(true);
    expect(pages.every((page) => page.lines.join('').length <= 120)).toBe(true);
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
});
