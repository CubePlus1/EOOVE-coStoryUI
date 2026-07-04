import { describe, expect, it } from 'vitest';
import { createMockWorld, getIdeaStatus, submitIdeaMockWorld, tickMockWorld } from './story';

describe('mock hackathon engine v4 idea model', () => {
  it('starts with an edition, AI teams, agents, seeded ideas, and no retired v3 state', () => {
    const world = createMockWorld();

    expect(world.edition).toMatchObject({
      no: 7,
      phase: 'early_dev',
      durationMinutes: 45,
    });
    expect(world.teams).toHaveLength(3);
    expect(world.agents.some((agent) => agent.role === 'judge')).toBe(true);
    expect(world.ideas.length).toBeGreaterThanOrEqual(3);
    expect(Object.keys(world)).not.toEqual(expect.arrayContaining(['template', 'batches', 'rules', 'stories']));
    expect(JSON.stringify(world)).not.toContain(['煎', '饼', '侠'].join(''));
    expect(JSON.stringify(world)).not.toContain(['小', '满', '和', '梅', '老', '板'].join(''));
    expect(JSON.stringify(world)).not.toContain(['宇宙', '临时', '维修区'].join(''));
  });

  it('accepts a short idea and returns a receipt for tracking', () => {
    const world = createMockWorld();

    const result = submitIdeaMockWorld(world, {
      text: '让评委的咖啡自动写点评',
      investorName: '林一',
      email: 'lin@example.com',
    });

    expect(result).toMatchObject({
      accepted: true,
      ideaId: 'idea_004',
      receiptNo: 'HK7-004',
      text: '让评委的咖啡自动写点评',
      investorName: '林一',
    });
    expect(world.ideas.at(-1)).toMatchObject({
      ideaId: 'idea_004',
      status: 'pooled',
      investorName: '林一',
      email: 'lin@example.com',
    });
  });

  it('rejects invalid ideas before they can enter printable state', () => {
    const world = createMockWorld();

    expect(submitIdeaMockWorld(world, { text: '这是一条超过三十个字的点子用于测试输入防线是否会立刻拦截并返回' })).toEqual({
      accepted: false,
      error: { code: 'REJECTED', message: '组委会认为这个点子过于超前,换一个吧' },
    });
    expect(submitIdeaMockWorld(world, { text: '黑掉全场网络' })).toEqual({
      accepted: false,
      error: { code: 'REJECTED', message: '组委会认为这个点子过于超前,换一个吧' },
    });
  });

  it('generates first gossip and claim/progress within ticks for the tracking page', () => {
    const world = createMockWorld();
    const result = submitIdeaMockWorld(world, { text: '给猫写融资计划书' });

    if (!result.accepted) {
      throw new Error('Expected idea to be accepted');
    }

    tickMockWorld(world, 25);
    const firstStatus = getIdeaStatus(world, result.ideaId);

    expect(firstStatus).toMatchObject({
      ideaId: result.ideaId,
      status: 'claimed',
      teamName: expect.any(String),
      progress: expect.any(Number),
      gossip: expect.arrayContaining([expect.stringContaining('给猫写融资计划书')]),
    });
    expect(firstStatus.timeline.map((item) => item.key)).toEqual(
      expect.arrayContaining(['accepted', 'gossiped', 'claimed', 'developing']),
    );
    expect(firstStatus.currentBug).toContain('给猫写融资计划书');
  });
});
