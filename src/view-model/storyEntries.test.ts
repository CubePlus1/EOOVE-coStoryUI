import { describe, expect, it } from 'vitest';
import { createMockWorld, joinMockWorld } from '../mock/story';
import {
  getPersonalStoryEntries,
  getRepairLedger,
  getWallStoryEntries,
  toStoryEntry,
} from './storyEntries';

describe('story entry view model v3', () => {
  it('normalizes a repair story into a segmented display entry', () => {
    const state = createMockWorld();
    const story = state.stories[0];

    const entry = toStoryEntry(story);

    expect(entry).toEqual({
      id: story.id,
      title: `修复报告 ${story.id}`,
      incident: story.incident,
      rule: story.rule,
      segments: story.segments,
      members: story.members,
    });
    expect(entry).not.toHaveProperty('type');
    expect(entry).not.toHaveProperty('chronicle');
  });

  it('returns the centered wall flow from repair stories', () => {
    const state = createMockWorld();

    const entries = getWallStoryEntries(state, 1);

    expect(entries).toHaveLength(1);
    expect(entries[0].title).toBe('修复报告 1');
  });

  it('filters personal entries by story membership and exposes the repair ledger', () => {
    const state = createMockWorld();
    const joined = joinMockWorld(state, { templateId: state.template.templateId, edits: { name: '阿桥' } });
    joinMockWorld(state, { templateId: state.template.templateId, edits: { name: '小炉' } });
    joinMockWorld(state, { templateId: state.template.templateId, edits: { name: '南星' } });

    if (!joined.accepted) {
      throw new Error('Expected join to be accepted');
    }

    const personalEntries = getPersonalStoryEntries(state, joined.charId);
    const ledger = getRepairLedger(state);

    expect(personalEntries).toHaveLength(1);
    expect(personalEntries[0].members.some((member) => member.charId === joined.charId)).toBe(true);
    expect(ledger).toEqual({
      repaired: 2,
      total: 10,
      latestRule: state.rules.at(-1)?.text,
      rules: state.rules,
      isFinale: false,
    });
  });
});
