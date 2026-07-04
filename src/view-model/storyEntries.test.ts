import { describe, expect, it } from 'vitest';
import { createMockWorld, submitIdeaMockWorld, tickMockWorld } from '../mock/story';
import { getAsciiBookPages, getEditionDigest, getIdeaTimeline } from './storyEntries';

describe('hackathon view-model helpers', () => {
  it('builds a phone tracking timeline from idea state and world events', () => {
    const world = createMockWorld();
    const submitted = submitIdeaMockWorld(world, { text: '把排队系统变成乐队' });

    if (!submitted.accepted) {
      throw new Error('Expected idea to be accepted');
    }

    tickMockWorld(world, 25);
    const timeline = getIdeaTimeline(world, submitted.ideaId);

    expect(timeline).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ key: 'accepted', reached: true }),
        expect.objectContaining({ key: 'gossiped', reached: true }),
        expect.objectContaining({ key: 'claimed', reached: true }),
        expect.objectContaining({ key: 'developing', reached: true }),
        expect.objectContaining({ key: 'pitch', reached: false }),
      ]),
    );
  });

  it('summarizes the active edition without previous ledger concepts', () => {
    const world = createMockWorld();
    const digest = getEditionDigest(world);

    expect(digest).toEqual({
      label: '第7届',
      phaseLabel: '开发前期',
      teamCount: 3,
      ideaCount: world.ideas.length,
      activeProjectCount: 3,
    });
    expect(JSON.stringify(digest)).not.toContain('旧账本');
  });

  it('renders all big-screen book content as ASCII UI panels', () => {
    const world = createMockWorld();
    const pages = getAsciiBookPages(world);

    expect(pages.length).toBeGreaterThan(2);
    expect(pages.every((page) => page.lines[0].startsWith('+'))).toBe(true);
    expect(pages.every((page) => page.lines.some((line) => line.startsWith('|')))).toBe(true);
    expect(pages.some((page) => page.lines.join('\n').includes('[TEAM]'))).toBe(true);
  });
});
