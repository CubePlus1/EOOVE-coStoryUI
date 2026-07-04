export type HackathonPhase = 'opening' | 'early_dev' | 'mid_crisis' | 'deadline' | 'pitch' | 'awards';
export type AgentRole = 'hacker' | 'judge';
export type IdeaStatus = 'pooled' | 'claimed' | 'developing' | 'pivoted' | 'presented' | 'awarded' | 'carried_over';
export type EventType = 'accepted' | 'gossip' | 'claimed' | 'progress' | 'bug' | 'pitch' | 'award';

export interface Edition {
  no: number;
  phase: HackathonPhase;
  durationMinutes: number;
  phaseEndsInSeconds: number;
}

export interface Agent {
  agentId: string;
  name: string;
  role: AgentRole;
  persona: string;
  stack: string;
  catchphrase: string;
  teamId?: string;
  location: '工位区' | '泡面咖啡角' | '天台' | '路演台' | '评委席';
  intent: string;
}

export interface Team {
  teamId: string;
  name: string;
  memberIds: string[];
  ideaId?: string;
  currentForm: string;
  progress: number;
  currentBug: string;
  pitch?: string;
  review?: string;
  rank?: number;
}

export interface Idea {
  ideaId: string;
  text: string;
  investorName?: string;
  email?: string;
  receiptNo: string;
  status: IdeaStatus;
  teamId?: string;
  currentForm: string;
  progress: number;
  currentBug: string;
  review?: string;
  rank?: number;
  createdAt: number;
}

export interface WorldEvent {
  eventId: number;
  type: EventType;
  ideaId?: string;
  teamId?: string;
  location: Agent['location'];
  text: string;
  createdAt: number;
}

export interface MockStoryState {
  edition: Edition;
  agents: Agent[];
  teams: Team[];
  ideas: Idea[];
  events: WorldEvent[];
  nextIdeaId: number;
  nextEventId: number;
  nowTick: number;
}

export interface IdeaInput {
  text: string;
  investorName?: string;
  email?: string;
}

export type SubmitIdeaResult =
  | {
      accepted: true;
      ideaId: string;
      receiptNo: string;
      text: string;
      investorName?: string;
    }
  | {
      accepted: false;
      error: {
        code: 'REJECTED';
        message: string;
      };
    };

export interface IdeaTimelineItem {
  key: 'accepted' | 'gossiped' | 'claimed' | 'developing' | 'pitch' | 'rank';
  label: string;
  detail: string;
  reached: boolean;
}

export interface IdeaStatusView {
  ideaId: string;
  receiptNo: string;
  text: string;
  investorName?: string;
  status: IdeaStatus;
  teamName?: string;
  currentForm: string;
  progress: number;
  currentBug: string;
  gossip: string[];
  review?: string;
  rank?: number;
  timeline: IdeaTimelineItem[];
}

const rejectionMessage = '组委会认为这个点子过于超前,换一个吧';
const sensitiveWords = ['黑掉', '攻击', '暴力', '杀', '血', '炸', '违法'];

const seededAgents: Agent[] = [
  {
    agentId: 'agent_01',
    name: '后端仔·倔',
    role: 'hacker',
    persona: 'Rust 原教旨,认为所有 demo 都缺一个队列',
    stack: 'Rust / SQLite',
    catchphrase: '这个用 Rust 重写一遍就好了',
    teamId: 'team_01',
    location: '工位区',
    intent: '想证明类型系统能救场',
  },
  {
    agentId: 'agent_02',
    name: 'PPT侠·嘴强',
    role: 'hacker',
    persona: '零代码路演专家,会把 bug 讲成战略',
    stack: 'Slides / Figma',
    catchphrase: 'demo 不重要,故事重要',
    teamId: 'team_01',
    location: '泡面咖啡角',
    intent: '正在给项目改一个更融资的名字',
  },
  {
    agentId: 'agent_03',
    name: '前端猫·像素眼',
    role: 'hacker',
    persona: '会为 1px 的错位暂停全队开发',
    stack: 'React / Motion',
    catchphrase: '这不是动画,这是信任建设',
    teamId: 'team_02',
    location: '工位区',
    intent: '准备把异常态做得像功能',
  },
  {
    agentId: 'agent_04',
    name: '算法师·玄',
    role: 'hacker',
    persona: '喜欢给简单问题套三层 embedding',
    stack: 'Python / Vector DB',
    catchphrase: '我们先做一个轻量多智能体框架',
    teamId: 'team_02',
    location: '天台',
    intent: '在解释为什么召回率不背锅',
  },
  {
    agentId: 'agent_05',
    name: '运维哥·稳',
    role: 'hacker',
    persona: '总能在最后十分钟找到环境变量',
    stack: 'Docker / Shell',
    catchphrase: '先别动,我看下日志',
    teamId: 'team_03',
    location: '工位区',
    intent: '想把所有服务塞进一个脚本',
  },
  {
    agentId: 'agent_06',
    name: '增长妹·狠',
    role: 'hacker',
    persona: '任何按钮都能解释成漏斗优化',
    stack: 'Copy / Analytics',
    catchphrase: '先让用户以为自己赢了',
    teamId: 'team_03',
    location: '泡面咖啡角',
    intent: '正在寻找能上墙的数字',
  },
  {
    agentId: 'judge_01',
    name: '评委A·刀口',
    role: 'judge',
    persona: '专问商业闭环',
    stack: 'VC / Product',
    catchphrase: '谁会为这个付钱',
    location: '评委席',
    intent: '等一个能自圆其说的 demo',
  },
  {
    agentId: 'judge_02',
    name: '评委B·验收',
    role: 'judge',
    persona: '专戳可行性',
    stack: 'Architecture / Security',
    catchphrase: '现场跑一下',
    location: '评委席',
    intent: '寻找最诚实的失败',
  },
];

export function createMockWorld(override: Partial<Edition> = {}): MockStoryState {
  const ideas: Idea[] = [
    makeIdea(1, '让冰箱替室友道歉', 'HK7-001', 'claimed', 'team_01', '会道歉的共享冰箱插件', 42, '冰箱只愿意用冷笑话道歉', '阿北'),
    makeIdea(2, '把排队系统变成乐队', 'HK7-002', 'developing', 'team_02', '等待队列即兴合奏器', 58, '鼓点和叫号同时延迟三拍', '匿名投资人'),
    makeIdea(3, '给会议纪要加情绪温度', 'HK7-003', 'pivoted', 'team_03', '会议情绪灭火器', 34, '低气压被识别成空调故障', 'Mira'),
  ];

  return {
    edition: {
      no: 7,
      phase: 'early_dev',
      durationMinutes: 45,
      phaseEndsInSeconds: 720,
      ...override,
    },
    agents: seededAgents.map((agent) => ({ ...agent })),
    teams: [
      {
        teamId: 'team_01',
        name: 'Null Pointer Club',
        memberIds: ['agent_01', 'agent_02'],
        ideaId: 'idea_001',
        currentForm: ideas[0].currentForm,
        progress: ideas[0].progress,
        currentBug: ideas[0].currentBug,
      },
      {
        teamId: 'team_02',
        name: 'Demo Driven Lab',
        memberIds: ['agent_03', 'agent_04'],
        ideaId: 'idea_002',
        currentForm: ideas[1].currentForm,
        progress: ideas[1].progress,
        currentBug: ideas[1].currentBug,
      },
      {
        teamId: 'team_03',
        name: 'Last Minute Angels',
        memberIds: ['agent_05', 'agent_06'],
        ideaId: 'idea_003',
        currentForm: ideas[2].currentForm,
        progress: ideas[2].progress,
        currentBug: ideas[2].currentBug,
      },
    ],
    ideas,
    events: [
      makeEvent(1, 'gossip', 'idea_001', 'team_01', '泡面咖啡角', 'PPT侠·嘴强听说「让冰箱替室友道歉」可能比社交产品更诚实'),
      makeEvent(2, 'progress', 'idea_002', 'team_02', '工位区', 'Demo Driven Lab 把叫号声接进节拍器,进度推进到 58%'),
      makeEvent(3, 'bug', 'idea_003', 'team_03', '天台', 'Last Minute Angels 发现会议越沉默,温度计越自信'),
    ],
    nextIdeaId: 4,
    nextEventId: 4,
    nowTick: 1,
  };
}

export function submitIdeaMockWorld(world: MockStoryState, input: IdeaInput): SubmitIdeaResult {
  const text = input.text.trim();
  if (!isValidIdea(text)) {
    return { accepted: false, error: { code: 'REJECTED', message: rejectionMessage } };
  }

  const ideaNumber = world.nextIdeaId;
  const ideaId = `idea_${String(ideaNumber).padStart(3, '0')}`;
  const receiptNo = `HK${world.edition.no}-${String(ideaNumber).padStart(3, '0')}`;
  const idea: Idea = {
    ideaId,
    text,
    investorName: input.investorName?.trim() || undefined,
    email: input.email?.trim() || undefined,
    receiptNo,
    status: 'pooled',
    currentForm: text,
    progress: 0,
    currentBug: '等待 AI 队伍第一次碰撞',
    createdAt: world.nowTick,
  };

  world.ideas.push(idea);
  world.nextIdeaId += 1;
  addEvent(world, 'accepted', ideaId, undefined, '评委席', `组委会受理新 idea:「${text}」`);

  return {
    accepted: true,
    ideaId,
    receiptNo,
    text,
    investorName: idea.investorName,
  };
}

export function tickMockWorld(world: MockStoryState, seconds = 25): void {
  world.nowTick += 1;
  world.edition.phaseEndsInSeconds = Math.max(0, world.edition.phaseEndsInSeconds - seconds);

  const nextPooled = world.ideas.find((idea) => idea.status === 'pooled');
  if (nextPooled) {
    const team = chooseTeam(world);
    nextPooled.status = 'claimed';
    nextPooled.teamId = team.teamId;
    nextPooled.currentForm = shapeIdea(nextPooled.text, team.name);
    nextPooled.progress = 12 + (world.nowTick % 9);
    nextPooled.currentBug = makeBug(nextPooled.text, team.name);
    team.ideaId = nextPooled.ideaId;
    team.currentForm = nextPooled.currentForm;
    team.progress = nextPooled.progress;
    team.currentBug = nextPooled.currentBug;
    addEvent(world, 'gossip', nextPooled.ideaId, team.teamId, '泡面咖啡角', `${team.name}听说有人投了「${nextPooled.text}」,决定先吵三分钟`);
    addEvent(world, 'claimed', nextPooled.ideaId, team.teamId, '工位区', `${team.name}认领「${nextPooled.text}」并改造成「${nextPooled.currentForm}」`);
    addEvent(world, 'bug', nextPooled.ideaId, team.teamId, '工位区', `${team.name}遇到 bug: ${nextPooled.currentBug}`);
    return;
  }

  for (const team of world.teams) {
    if (!team.ideaId) {
      continue;
    }
    const idea = world.ideas.find((item) => item.ideaId === team.ideaId);
    if (!idea || idea.status === 'awarded') {
      continue;
    }
    const nextProgress = Math.min(99, team.progress + 3 + (world.nowTick % 5));
    team.progress = nextProgress;
    idea.progress = nextProgress;
    idea.status = nextProgress >= 72 ? 'developing' : idea.status;
    if (world.nowTick % 2 === 0) {
      team.currentBug = makeBug(idea.text, team.name);
      idea.currentBug = team.currentBug;
      addEvent(world, 'progress', idea.ideaId, team.teamId, '工位区', `${team.name}把「${idea.currentForm}」推进到 ${nextProgress}%`);
    }
  }
}

export function getIdeaStatus(world: MockStoryState, ideaId: string): IdeaStatusView {
  const idea = world.ideas.find((item) => item.ideaId === ideaId);
  if (!idea) {
    return {
      ideaId,
      receiptNo: 'UNKNOWN',
      text: '未找到 idea',
      status: 'carried_over',
      currentForm: '等待下一届',
      progress: 0,
      currentBug: '没有可追踪记录',
      gossip: [],
      timeline: buildTimeline(undefined, []),
    };
  }

  const team = idea.teamId ? world.teams.find((item) => item.teamId === idea.teamId) : undefined;
  const events = world.events.filter((event) => event.ideaId === idea.ideaId);
  return {
    ideaId: idea.ideaId,
    receiptNo: idea.receiptNo,
    text: idea.text,
    investorName: idea.investorName,
    status: idea.status,
    teamName: team?.name,
    currentForm: team?.currentForm ?? idea.currentForm,
    progress: team?.progress ?? idea.progress,
    currentBug: team?.currentBug ?? idea.currentBug,
    gossip: events.filter((event) => event.type === 'gossip').map((event) => event.text),
    review: idea.review,
    rank: idea.rank,
    timeline: buildTimeline(idea, events),
  };
}

function makeIdea(
  index: number,
  text: string,
  receiptNo: string,
  status: IdeaStatus,
  teamId: string,
  currentForm: string,
  progress: number,
  currentBug: string,
  investorName?: string,
): Idea {
  return {
    ideaId: `idea_${String(index).padStart(3, '0')}`,
    text,
    investorName,
    receiptNo,
    status,
    teamId,
    currentForm,
    progress,
    currentBug,
    createdAt: 0,
  };
}

function makeEvent(
  eventId: number,
  type: EventType,
  ideaId: string | undefined,
  teamId: string | undefined,
  location: Agent['location'],
  text: string,
): WorldEvent {
  return { eventId, type, ideaId, teamId, location, text, createdAt: eventId };
}

function addEvent(
  world: MockStoryState,
  type: EventType,
  ideaId: string | undefined,
  teamId: string | undefined,
  location: Agent['location'],
  text: string,
): void {
  world.events.push(makeEvent(world.nextEventId, type, ideaId, teamId, location, text));
  world.nextEventId += 1;
}

function chooseTeam(world: MockStoryState): Team {
  return [...world.teams].sort((a, b) => a.progress - b.progress)[0] ?? world.teams[0];
}

function shapeIdea(text: string, teamName: string): string {
  const suffix = teamName.includes('Demo') ? '现场可演示版' : teamName.includes('Null') ? '低延迟插件' : '增长闭环工具';
  return `${text}${suffix}`;
}

function makeBug(text: string, teamName: string): string {
  const bugPool = [
    `${text}的按钮只在评委走近时消失`,
    `${teamName}把测试数据误当融资故事`,
    `${text}的通知每次都提前庆祝失败`,
    `${teamName}发现 demo 成功时日志反而沉默`,
  ];
  return bugPool[(text.length + teamName.length) % bugPool.length];
}

function buildTimeline(idea: Idea | undefined, events: WorldEvent[]): IdeaTimelineItem[] {
  const has = (type: EventType) => events.some((event) => event.type === type);
  return [
    {
      key: 'accepted',
      label: '受理',
      detail: idea ? `编号 ${idea.receiptNo}` : '等待受理',
      reached: Boolean(idea),
    },
    {
      key: 'gossiped',
      label: '被议论',
      detail: has('gossip') ? '泡面咖啡角已经传开' : '等待第一次走廊八卦',
      reached: has('gossip'),
    },
    {
      key: 'claimed',
      label: '被认领',
      detail: idea?.teamId ? 'AI 队伍已把它拖进工位区' : '等待队伍下手',
      reached: Boolean(idea?.teamId),
    },
    {
      key: 'developing',
      label: '开发中',
      detail: idea ? `进度 ${idea.progress}%` : '等待进度',
      reached: Boolean(idea && idea.progress > 0),
    },
    {
      key: 'pitch',
      label: '路演',
      detail: has('pitch') ? '已经登台' : '等待被讲成一个故事',
      reached: has('pitch') || idea?.status === 'presented' || idea?.status === 'awarded',
    },
    {
      key: 'rank',
      label: '名次',
      detail: idea?.rank ? `第 ${idea.rank} 名` : '等待评委毒打',
      reached: Boolean(idea?.rank),
    },
  ];
}

function isValidIdea(text: string): boolean {
  if (text.length === 0 || text.length > 30) {
    return false;
  }
  return !sensitiveWords.some((word) => text.includes(word));
}
