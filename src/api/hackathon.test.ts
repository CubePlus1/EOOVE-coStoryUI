import { describe, expect, it } from 'vitest';
import { apiIdeaToTrackedIdea, apiWorldToStoryState } from './hackathon';

describe('hackathon API adapter', () => {
  it('maps backend world responses into the screen view model', () => {
    const world = apiWorldToStoryState({
      edition: { no: 1, phase: 'early_dev', phaseEndsAt: 1000 },
      agents: [
        { id: 'h_backend', name: '后端仔·倔', location: '工位区', teamId: 'team_1', talking: false },
        { id: 'j_pitch', name: '评委A·刀口', location: '评委席', teamId: null, talking: false },
      ],
      conversations: [
        {
          id: 2,
          location: '泡面咖啡角',
          lines: [
            { speakerId: 'h_backend', text: '听说有人投了给猫做相亲App' },
          ],
        },
      ],
      projects: [
        {
          projectId: 7,
          ideaId: 7,
          teamName: '泡面独角兽',
          ideaText: '给猫做相亲App',
          currentForm: '给猫做相亲App路演版',
          progress: 27,
          currentBug: '猫会把按钮当逗猫棒',
          artifact: { artifactId: 3, type: 'html', title: 'Demo', summary: 'summary', version: 1, url: '/artifacts/idea-7.html', apiUrl: '/api/artifact/3' },
        },
      ],
      events: [
        { id: 1, type: 'idea_received', ideaId: 7, receiptNo: 'E01-I0007', idea: '给猫做相亲App' },
        { id: 2, type: 'gossip', idea: '给猫做相亲App', text: '泡面角有人提到了你的idea: 给猫做相亲App' },
        { id: 3, type: 'project_update', ideaId: 7, progress: 27, currentBug: '猫会把按钮当逗猫棒' },
      ],
    });

    expect(world.edition).toMatchObject({ no: 1, phase: 'early_dev' });
    expect(world.agents[0]).toMatchObject({ agentId: 'h_backend', name: '后端仔·倔', role: 'hacker' });
    expect(world.agents[1]).toMatchObject({ role: 'judge' });
    expect(world.teams[0]).toMatchObject({
      teamId: 'team_1',
      name: '泡面独角兽',
      ideaId: 'idea_7',
      progress: 27,
    });
    expect(world.ideas[0]).toMatchObject({
      ideaId: 'idea_7',
      text: '给猫做相亲App',
      receiptNo: 'E01-I0007',
      status: 'developing',
    });
    expect(world.events.map((event) => event.type)).toEqual(['accepted', 'gossip', 'progress']);
  });

  it('maps backend idea tracking responses into phone timeline state', () => {
    const tracked = apiIdeaToTrackedIdea({
      ideaId: 7,
      receiptNo: 'E01-I0007',
      status: 'awarded',
      teamName: '泡面独角兽',
      projectId: 7,
      currentForm: '给猫写简历',
      progress: 100,
      currentBug: '没有 bug,只有评委误解',
      artifact: { artifactId: 3, type: 'html', title: 'Demo', summary: 'summary', version: 2, url: '/artifacts/idea-7.html', apiUrl: '/api/artifact/3' },
      gossip: ['泡面角有人提到了你的idea: 给猫做相亲App'],
      review: 'AI评委: 很离谱但能跑',
      rank: 1,
    }, '给猫做相亲App');

    expect(tracked).toMatchObject({
      ideaId: 'idea_7',
      receiptNo: 'E01-I0007',
      text: '给猫做相亲App',
      status: 'awarded',
      teamName: '泡面独角兽',
      currentForm: '给猫写简历',
      rank: 1,
    });
    expect(tracked.timeline).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ key: 'gossiped', reached: true }),
        expect.objectContaining({ key: 'rank', reached: true }),
      ]),
    );
  });

  it('updates project progress from newer backend world snapshots while keeping prior events', () => {
    const first = apiWorldToStoryState({
      edition: { no: 1, phase: 'early_dev', phaseEndsAt: 1000 },
      agents: [
        { id: 'h_backend', name: '后端仔·倔', location: '工位区', teamId: 'team_1', talking: false },
      ],
      conversations: [],
      projects: [
        {
          projectId: 7,
          ideaId: 7,
          teamName: '泡面独角兽',
          ideaText: '给猫做相亲App',
          currentForm: '给猫做相亲App路演版',
          progress: 27,
          currentBug: '猫会把按钮当逗猫棒',
          artifact: { artifactId: 3, type: 'html', title: 'Demo', summary: 'summary', version: 1, url: '/artifacts/idea-7.html', apiUrl: '/api/artifact/3' },
        },
      ],
      events: [
        { id: 1, type: 'idea_received', ideaId: 7, receiptNo: 'E01-I0007', idea: '给猫做相亲App' },
        { id: 2, type: 'project_update', ideaId: 7, progress: 27, currentBug: '猫会把按钮当逗猫棒' },
      ],
    });

    const second = apiWorldToStoryState({
      edition: { no: 1, phase: 'early_dev', phaseEndsAt: 1000 },
      agents: [
        { id: 'h_backend', name: '后端仔·倔', location: '工位区', teamId: 'team_1', talking: false },
      ],
      conversations: [],
      projects: [
        {
          projectId: 7,
          ideaId: 7,
          teamName: '泡面独角兽',
          ideaText: '给猫做相亲App',
          currentForm: '给猫做相亲App路演版',
          progress: 64,
          currentBug: '推荐理由还不够清楚',
          artifact: { artifactId: 3, type: 'html', title: 'Demo', summary: 'summary', version: 2, url: '/artifacts/idea-7.html', apiUrl: '/api/artifact/3' },
        },
      ],
      events: [
        { id: 3, type: 'project_update', ideaId: 7, progress: 64, currentBug: '推荐理由还不够清楚' },
      ],
    }, first);

    expect(second.teams[0]).toMatchObject({ progress: 64, currentBug: '推荐理由还不够清楚' });
    expect(second.ideas[0]).toMatchObject({ progress: 64, currentBug: '推荐理由还不够清楚' });
    expect(second.events.map((event) => event.eventId)).toEqual([1, 2, 3]);
    expect(second.events.at(-1)?.text).toContain('推荐理由还不够清楚');
  });
});
