import { describe, expect, it } from 'vitest';
import { createMockWorld, joinMockWorld, tickMockWorld } from './story';

describe('mock story engine v2', () => {
  it('starts from the open-world legend contract without v1 round state', () => {
    const world = createMockWorld();

    expect(world.world).toEqual({
      legend: expect.any(String),
      clueCount: 5,
      nextTwistAt: 8,
      nextRevealAt: 20,
      actSeq: 137,
    });
    expect('locations' in world).toBe(false);
    expect('hopeHint' in world.world).toBe(false);
    expect(world.template.tags).toHaveLength(3);
    expect(world.template.tagOptions.length).toBeGreaterThanOrEqual(5);
  });

  it('joins from a template card, applies name and tag edits, and creates a first act', () => {
    const world = createMockWorld();

    const result = joinMockWorld(world, {
      templateId: world.template.templateId,
      edits: { name: '阿桥', tagSwap: '嘴硬' },
      email: 'hero@example.com',
    });

    if (!result.accepted) {
      throw new Error('Expected join to be accepted');
    }

    expect(result).toMatchObject({
      name: '阿桥',
      tags: expect.arrayContaining(['嘴硬']),
      firstActId: 140,
    });
    expect(world.world.clueCount).toBe(6);
    expect(world.world.actSeq).toBe(138);
    expect(world.acts.at(-1)).toMatchObject({
      id: result.firstActId,
      type: 'act',
      involved: [result.charId],
    });
    expect(world.acts.at(-1)).not.toHaveProperty('location');
  });

  it('rejects long or sensitive edited names without consuming the template', () => {
    const world = createMockWorld();

    const longName = joinMockWorld(world, {
      templateId: world.template.templateId,
      edits: { name: '名字真的超过八个字' },
    });
    const sensitiveName = joinMockWorld(world, {
      templateId: world.template.templateId,
      edits: { name: '暴力王' },
    });

    expect(longName).toEqual({
      accepted: false,
      error: { code: 'REJECTED', message: '这个名字被世界吞掉了,换一个吧' },
    });
    expect(sensitiveName).toEqual({
      accepted: false,
      error: { code: 'REJECTED', message: '这个名字被世界吞掉了,换一个吧' },
    });
    expect(world.characters.some((character) => character.name === '暴力王')).toBe(false);
  });

  it('creates twist and reveal beats from clue progression', () => {
    const world = createMockWorld({ clueCount: 7, actSeq: 200 });

    tickMockWorld(world, '糖葫芦摊的风铃突然倒着响。');

    expect(world.world.clueCount).toBe(8);
    expect(world.world.actSeq).toBe(202);
    expect(world.acts.at(-1)?.type).toBe('twist');
    expect(world.world.legend).toContain('后来大家才发现');

    const revealWorld = createMockWorld({ clueCount: 19, actSeq: 300 });
    tickMockWorld(revealWorld, '所有纸灯同时指向井口。');

    expect(revealWorld.world.clueCount).toBe(0);
    expect(revealWorld.acts.at(-1)?.type).toBe('reveal');
  });
});
