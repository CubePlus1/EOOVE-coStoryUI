import { describe, expect, it } from 'vitest';
import { createMockWorld } from './mock/story';
import { buildBookPages } from './App';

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
});
