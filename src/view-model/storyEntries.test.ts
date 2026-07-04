import { describe, expect, it } from 'vitest';
import { createMockWorld, joinMockWorld } from '../mock/story';
import {
  getPersonalStoryEntries,
  getStoryFlowEntries,
  getWallStoryEntries,
  toStoryEntry,
} from './storyEntries';

describe('story entry view model v2', () => {
  it('normalizes an act into a location-free display entry', () => {
    const story = createMockWorld();
    const act = story.acts[0];

    const entry = toStoryEntry(act);

    expect(entry).toEqual({
      id: act.id,
      title: `篇章 ${act.seq}`,
      text: act.narrative,
      chronicle: act.chronicle,
      type: act.type,
      involved: act.involved,
    });
    expect(entry).not.toHaveProperty('location');
    expect(entry).not.toHaveProperty('round');
  });

  it('returns one centered wall story flow instead of location sections', () => {
    const story = createMockWorld();

    const entries = getWallStoryEntries(story, 2);

    expect(entries).toHaveLength(2);
    expect(entries.every((entry) => entry.title.startsWith('篇章'))).toBe(true);
  });

  it('uses the same entry shape for world and personal feeds', () => {
    const story = createMockWorld();
    const joined = joinMockWorld(story, { templateId: story.template.templateId });

    if (!joined.accepted) {
      throw new Error('Expected join to be accepted');
    }

    const worldEntries = getStoryFlowEntries(story, 7);
    const personalEntries = getPersonalStoryEntries(story, joined.charId, 6);

    expect(worldEntries).toHaveLength(Math.min(story.acts.length, 7));
    expect(personalEntries.every((entry) => entry.involved.includes(joined.charId))).toBe(true);
    expect(worldEntries[0]).toHaveProperty('text');
    expect(personalEntries[0]).toHaveProperty('chronicle');
  });
});
