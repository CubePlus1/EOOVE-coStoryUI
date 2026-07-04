import { describe, expect, it } from 'vitest';
import { createMockWorld, joinMockWorld, tickMockWorld } from './story';

describe('mock story engine v2 sandwich chapter model', () => {
  it('starts from the chapter-opening contract without v1 round or clue state', () => {
    const world = createMockWorld();

    expect(world.world).toEqual({
      chapterOpening: expect.any(String),
      fillCount: 3,
      fillTarget: 12,
      actSeq: 137,
    });
    expect('locations' in world).toBe(false);
    expect('hopeHint' in world.world).toBe(false);
    expect('legend' in world.world).toBe(false);
    expect('clueCount' in world.world).toBe(false);
    expect(world.acts[0].type).toBe('opening');
  });

  it('joins from a template card and fills the current chapter middle', () => {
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
    expect(world.world.fillCount).toBe(4);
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

  it('inserts chapter ending and next opening when the sandwich is filled', () => {
    const world = createMockWorld({ fillCount: 11, actSeq: 200 });

    tickMockWorld(world, '糖葫芦摊的风铃突然倒着响。');

    expect(world.world.fillCount).toBe(0);
    expect(world.world.actSeq).toBe(203);
    expect(world.acts.at(-2)?.type).toBe('ending');
    expect(world.acts.at(-1)?.type).toBe('opening');
    expect(world.world.chapterOpening).toContain('井底');
  });
});
