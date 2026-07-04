import { describe, expect, it } from 'vitest';
import { createMockWorld, getBatchStatus, joinMockWorld, tickMockWorld } from './story';

describe('mock story engine v3 repair-zone batch model', () => {
  it('starts from the repair ledger contract without retired v2 state', () => {
    const story = createMockWorld();

    expect(story.world).toEqual({
      phase: 'running',
      repairCount: 1,
      finaleTarget: 10,
    });
    expect(story.rules.at(-1)).toMatchObject({
      id: 1,
      text: expect.stringContaining('临时维修区'),
    });
    expect(story.stories[0]).toMatchObject({
      id: 1,
      incident: expect.any(String),
      rule: expect.any(String),
      segments: expect.arrayContaining([
        expect.objectContaining({
          text: expect.any(String),
          focusCharIds: expect.any(Array),
        }),
      ]),
      members: expect.arrayContaining([
        expect.objectContaining({ charId: 'c_01', type: 'human' }),
      ]),
    });
    expect(Object.keys(story)).not.toContain(['a', 'c', 't', 's'].join(''));
    expect(Object.keys(story.world)).toEqual(['phase', 'repairCount', 'finaleTarget']);
    expect(JSON.stringify(story)).not.toContain(['煎', '饼', '侠'].join(''));
    expect(JSON.stringify(story)).not.toContain(['摊', '饼', '铲'].join(''));
    expect(JSON.stringify(story)).not.toContain(['小', '满', '和', '梅', '老', '板'].join(''));
  });

  it('joins into a gathering batch and exposes live companions before story completion', () => {
    const story = createMockWorld();

    const result = joinMockWorld(story, {
      templateId: story.template.templateId,
      edits: { name: '阿桥', tagSwap: '嘴硬', quirk: '会把影子折成纸鹤' },
      email: 'hero@example.com',
    });

    if (!result.accepted) {
      throw new Error('Expected join to be accepted');
    }

    expect(result).toMatchObject({
      charId: 'c_05',
      batchId: 'b_01',
      etaSeconds: 45,
      name: '阿桥',
      origin: expect.any(String),
      quirk: '会把影子折成纸鹤',
    });
    const batch = getBatchStatus(story, result.batchId);
    expect(batch).toMatchObject({
      status: 'gathering',
      countdown: 45,
      members: [
        expect.objectContaining({ charId: result.charId, name: '阿桥', type: 'human' }),
      ],
    });
    expect(story.stories).toHaveLength(1);
  });

  it('opens a full repair story once the batch has enough members and records a new rule', () => {
    const story = createMockWorld();
    const first = joinMockWorld(story, { templateId: story.template.templateId, edits: { name: '阿桥' } });
    const second = joinMockWorld(story, { templateId: story.template.templateId, edits: { name: '小炉' } });
    const third = joinMockWorld(story, { templateId: story.template.templateId, edits: { name: '南星' } });

    if (!first.accepted || !second.accepted || !third.accepted) {
      throw new Error('Expected joins to be accepted');
    }

    const batch = getBatchStatus(story, first.batchId);
    expect(batch).toMatchObject({
      status: 'done',
      countdown: 0,
      storyId: 2,
    });
    expect(story.world.repairCount).toBe(2);
    expect(story.rules).toHaveLength(2);
    expect(story.stories.at(-1)).toMatchObject({
      id: 2,
      members: expect.arrayContaining([
        expect.objectContaining({ charId: first.charId, type: 'human' }),
        expect.objectContaining({ charId: second.charId, type: 'human' }),
        expect.objectContaining({ charId: third.charId, type: 'human' }),
      ]),
      personal: expect.objectContaining({
        [first.charId]: expect.stringContaining('阿桥'),
      }),
    });
  });

  it('uses AI residents to finish a stale batch and eventually enters finale', () => {
    const story = createMockWorld({ repairCount: 9, finaleTarget: 10 });
    const joined = joinMockWorld(story, { templateId: story.template.templateId, edits: { name: '独苗' } });

    if (!joined.accepted) {
      throw new Error('Expected join to be accepted');
    }

    tickMockWorld(story, 50);

    expect(getBatchStatus(story, joined.batchId)).toMatchObject({
      status: 'done',
      storyId: 2,
    });
    expect(story.stories.at(-1)?.members.filter((member) => member.type === 'ai')).toHaveLength(2);
    expect(story.world).toMatchObject({ phase: 'finale', repairCount: 10 });
  });
});
