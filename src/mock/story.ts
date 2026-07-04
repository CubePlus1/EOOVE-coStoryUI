export type WorldPhase = 'running' | 'finale';
export type BatchStatus = 'gathering' | 'weaving' | 'done';
export type CharacterType = 'human' | 'ai';

export interface WorldState {
  phase: WorldPhase;
  repairCount: number;
  finaleTarget: number;
}

export interface TemplateCard {
  templateId: string;
  name: string;
  origin: string;
  profile: string;
  quirk: string;
  tags: string[];
  tagOptions: string[];
}

export interface Character {
  charId: string;
  name: string;
  origin: string;
  profile: string;
  quirk: string;
  tags: string[];
  type: CharacterType;
  status: 'active' | 'leaving' | 'ended';
  lastSeenStory: number;
}

export interface StoryMember {
  charId: string;
  name: string;
  origin: string;
  type: CharacterType;
}

export interface StorySegment {
  text: string;
  focusCharIds: string[];
}

export interface RepairRule {
  id: number;
  storyId: number;
  text: string;
  createdAt: number;
}

export interface RepairStory {
  id: number;
  incident: string;
  segments: StorySegment[];
  members: StoryMember[];
  rule: string;
  personal: Record<string, string>;
  createdAt: number;
}

export interface Batch {
  batchId: string;
  status: BatchStatus;
  countdown: number;
  members: string[];
  storyId?: number;
}

export interface BatchView {
  status: BatchStatus;
  countdown: number;
  members: StoryMember[];
  storyId?: number;
}

export interface MockStoryState {
  world: WorldState;
  template: TemplateCard;
  characters: Character[];
  rules: RepairRule[];
  stories: RepairStory[];
  batches: Batch[];
  nextBatchId: number;
  nextCharacterId: number;
  nextRuleId: number;
  nextStoryId: number;
  incidentIndex: number;
  now: number;
}

export interface JoinInput {
  templateId: string;
  edits?: {
    name?: string;
    tagSwap?: string;
    quirk?: string;
  };
  email?: string;
}

export type JoinResult =
  | {
      accepted: true;
      charId: string;
      batchId: string;
      etaSeconds: number;
      name: string;
      origin: string;
      profile: string;
      quirk: string;
      tags: string[];
    }
  | {
      accepted: false;
      error: {
        code: 'REJECTED';
        message: string;
      };
    };

const BATCH_TARGET = 3;
const BATCH_SECONDS = 45;
const rejectedName = '这个名字被世界吞掉了,换一个吧';
const sensitiveWords = ['暴力', '杀', '死', '血', '仇'];

const incidents = [
  {
    incident: '维修区第七号裂缝开始倒放昨天的雨,每一滴都要求补一张过期车票。',
    rule: '雨天恐龙拥有优先购票权',
  },
  {
    incident: '星际电梯卡在赛博大唐和恐龙便利店之间,乘客只能用谜语找零。',
    rule: '所有电梯只接受押韵的零钱',
  },
  {
    incident: '月亮的保修贴掉进静电档案柜,导致全城影子开始申请加班费。',
    rule: '影子加班须由月亮盖章',
  },
  {
    incident: '临时宇宙的客服铃同时响了十次,每次都接通到一只会计乌龟。',
    rule: '龟壳发票可抵三秒时差',
  },
];

const aiResidents: Array<Omit<Character, 'lastSeenStory' | 'status'>> = [
  {
    charId: 'ai_01',
    name: '铆钉奶奶',
    origin: '蒸汽月台',
    profile: '随身带着一盒会唱歌的铆钉,专修不肯承认错误的门。',
    quirk: '能把叹气拧成螺丝',
    tags: ['稳', '会修', '嘴毒'],
    type: 'ai',
  },
  {
    charId: 'ai_02',
    name: '恐龙售票员',
    origin: '白垩纪候车厅',
    profile: '所有车票都从尾巴尖撕下来,从不承认自己手短。',
    quirk: '一跺脚就能给时间打孔',
    tags: ['认真', '易怒', '守规矩'],
    type: 'ai',
  },
  {
    charId: 'ai_03',
    name: '云端补丁师',
    origin: '第九朵云',
    profile: '给天气打补丁,但经常把晴天缝成口袋。',
    quirk: '能把云折成临时收据',
    tags: ['飘', '手巧', '怕晒'],
    type: 'ai',
  },
];

export function createMockWorld(override: Partial<WorldState> = {}): MockStoryState {
  const story: RepairStory = {
    id: 1,
    incident: incidents[0].incident,
    segments: [
      {
        text: '折光邮差把一枚退回的星际邮戳按在维修页角,纸面立刻浮出第一行自检记录。',
        focusCharIds: ['c_01'],
      },
      {
        text: '档案调音师和雨棚测绘员合上校准夹,书脊里传来批注:异常源,疑似与到场者有关。',
        focusCharIds: ['c_02', 'c_03'],
      },
    ],
    members: [
      { charId: 'c_01', name: '折光邮差', origin: '回声邮局', type: 'human' },
      { charId: 'c_02', name: '档案调音师', origin: '静电阅览室', type: 'ai' },
      { charId: 'c_03', name: '雨棚测绘员', origin: '折叠站台', type: 'human' },
    ],
    rule: incidents[0].rule,
    personal: {
      c_01: '折光邮差发现邮戳能把错页寄回原位,因此获得第一枚维修印记。',
      c_03: '雨棚测绘员把站台角度标在页边,它成了第一条可追踪的修复线。',
    },
    createdAt: 1,
  };

  return {
    world: {
      phase: 'running',
      repairCount: 1,
      finaleTarget: 10,
      ...override,
    },
    template: {
      templateId: 'tpl_tea_umbrella',
      name: '纸伞阿茶',
      origin: '赛博大唐伞铺',
      profile: '总说自己只是路过,但每次路过都会顺手拆掉一个宇宙故障。',
      quirk: '会把雨声折成临时地图',
      tags: ['嘴快', '护短', '怕冷'],
      tagOptions: ['嘴快', '护短', '怕冷', '嘴硬', '会装', '爱捡破烂'],
    },
    characters: [
      {
        charId: 'c_01',
        name: '折光邮差',
        origin: '回声邮局',
        profile: '负责投递被宇宙退回的地址,从不拆错信,只会拆错维度。',
        quirk: '能把邮戳盖成临时路标',
        tags: ['准时', '固执', '认路'],
        type: 'human',
        status: 'active',
        lastSeenStory: 1,
      },
      {
        charId: 'c_02',
        name: '档案调音师',
        origin: '静电阅览室',
        profile: '给旧档案校音,能听出哪一页正在假装沉默。',
        quirk: '能把噪声调成目录',
        tags: ['安静', '敏锐', '怕乱'],
        type: 'ai',
        status: 'active',
        lastSeenStory: 1,
      },
      {
        charId: 'c_03',
        name: '雨棚测绘员',
        origin: '折叠站台',
        profile: '测量每一把伞投下的阴影,专门记录不肯落地的雨。',
        quirk: '能把水痕量成坐标',
        tags: ['细致', '方向感好', '慢热'],
        type: 'human',
        status: 'active',
        lastSeenStory: 1,
      },
      {
        charId: 'c_04',
        name: '星图修士',
        origin: '欠账星图馆',
        profile: '把星图画在账本背面,欠账从不还,预言倒是很准。',
        quirk: '能把欠条折成星座',
        tags: ['神秘', '欠账', '认真'],
        type: 'ai',
        status: 'active',
        lastSeenStory: 1,
      },
    ],
    rules: [
      {
        id: 1,
        storyId: 1,
        text: '临时维修区内,葱香可作为报警声',
        createdAt: 1,
      },
    ],
    stories: [story],
    batches: [],
    nextBatchId: 1,
    nextCharacterId: 5,
    nextRuleId: 2,
    nextStoryId: 2,
    incidentIndex: 1,
    now: 1,
  };
}

export function joinMockWorld(world: MockStoryState, input: JoinInput): JoinResult {
  if (input.templateId !== world.template.templateId) {
    return { accepted: false, error: { code: 'REJECTED', message: rejectedName } };
  }

  const editedName = input.edits?.name?.trim();
  if (editedName && !isValidName(editedName)) {
    return { accepted: false, error: { code: 'REJECTED', message: rejectedName } };
  }

  const charId = `c_${String(world.nextCharacterId).padStart(2, '0')}`;
  world.nextCharacterId += 1;
  const tags = applyTagSwap(world.template.tags, world.template.tagOptions, input.edits?.tagSwap);
  const character: Character = {
    charId,
    name: editedName || world.template.name,
    origin: world.template.origin,
    profile: world.template.profile,
    quirk: input.edits?.quirk?.trim() || world.template.quirk,
    tags,
    type: 'human',
    status: 'active',
    lastSeenStory: world.world.repairCount,
  };
  world.characters.push(character);

  const batch = currentGatheringBatch(world);
  batch.members.push(charId);
  if (batch.members.length >= BATCH_TARGET) {
    completeBatch(world, batch);
  }

  return {
    accepted: true,
    charId,
    batchId: batch.batchId,
    etaSeconds: batch.countdown,
    name: character.name,
    origin: character.origin,
    profile: character.profile,
    quirk: character.quirk,
    tags,
  };
}

export function getBatchStatus(world: MockStoryState, batchId: string): BatchView {
  const batch = world.batches.find((item) => item.batchId === batchId);
  if (!batch) {
    return { status: 'done', countdown: 0, members: [] };
  }
  return {
    status: batch.status,
    countdown: batch.countdown,
    members: batch.members.map((charId) => storyMember(world, charId)),
    storyId: batch.storyId,
  };
}

export function tickMockWorld(world: MockStoryState, seconds = 30): void {
  world.now += 1;
  const batch = world.batches.find((item) => item.status === 'gathering');
  if (batch) {
    batch.countdown = Math.max(0, batch.countdown - seconds);
    if (batch.countdown === 0) {
      while (batch.members.length < BATCH_TARGET) {
        batch.members.push(addAiResident(world).charId);
      }
      completeBatch(world, batch);
    }
    return;
  }

  if (seconds >= 180 && world.world.phase === 'running') {
    const autoBatch = createBatch(world);
    while (autoBatch.members.length < BATCH_TARGET) {
      autoBatch.members.push(addAiResident(world).charId);
    }
    completeBatch(world, autoBatch);
  }
}

function currentGatheringBatch(world: MockStoryState): Batch {
  const existing = world.batches.find((batch) => batch.status === 'gathering');
  return existing ?? createBatch(world);
}

function createBatch(world: MockStoryState): Batch {
  const batch: Batch = {
    batchId: `b_${String(world.nextBatchId).padStart(2, '0')}`,
    status: 'gathering',
    countdown: BATCH_SECONDS,
    members: [],
  };
  world.nextBatchId += 1;
  world.batches.push(batch);
  return batch;
}

function completeBatch(world: MockStoryState, batch: Batch): void {
  if (batch.status === 'done') {
    return;
  }
  batch.status = 'weaving';
  const incident = incidents[world.incidentIndex % incidents.length];
  world.incidentIndex += 1;
  const members = batch.members.map((charId) => storyMember(world, charId));
  const storyId = world.nextStoryId;
  const ruleId = world.nextRuleId;
  const story: RepairStory = {
    id: storyId,
    incident: incident.incident,
    segments: members.map((member, index) => ({
      text: `${member.name}来自${member.origin},在第${index + 1}道裂缝旁把自己的怪癖接进维修流程。${member.name}坚持说这不是故障,只是宇宙临时需要一枚更离谱的补丁。`,
      focusCharIds: [member.charId],
    })).concat({
      text: `维修区在报告末尾批注:异常源,疑似与到场者有关。新规写入朱批:${incident.rule}。`,
      focusCharIds: members.map((member) => member.charId),
    }),
    members,
    rule: incident.rule,
    personal: Object.fromEntries(
      members.map((member) => [
        member.charId,
        `${member.name}被记录为本次修复的关键印章,其怪癖在金线合拢前发挥了一次决定性作用。`,
      ]),
    ),
    createdAt: world.now,
  };
  const rule: RepairRule = {
    id: ruleId,
    storyId,
    text: incident.rule,
    createdAt: world.now,
  };
  world.stories.push(story);
  world.rules.push(rule);
  world.nextStoryId += 1;
  world.nextRuleId += 1;
  world.world.repairCount += 1;
  for (const charId of batch.members) {
    const character = world.characters.find((item) => item.charId === charId);
    if (character) {
      character.lastSeenStory = storyId;
    }
  }
  if (world.world.repairCount >= world.world.finaleTarget) {
    world.world.phase = 'finale';
  }
  batch.status = 'done';
  batch.countdown = 0;
  batch.storyId = storyId;
}

function addAiResident(world: MockStoryState): Character {
  const base = aiResidents[(world.characters.filter((character) => character.type === 'ai').length - 2) % aiResidents.length];
  const character: Character = {
    ...base,
    charId: `ai_${String(world.nextCharacterId).padStart(2, '0')}`,
    status: 'active',
    lastSeenStory: world.world.repairCount,
  };
  world.nextCharacterId += 1;
  world.characters.push(character);
  return character;
}

function storyMember(world: MockStoryState, charId: string): StoryMember {
  const character = world.characters.find((item) => item.charId === charId);
  if (!character) {
    return { charId, name: charId, origin: '未知维修区', type: 'ai' };
  }
  return {
    charId: character.charId,
    name: character.name,
    origin: character.origin,
    type: character.type,
  };
}

function applyTagSwap(tags: string[], options: string[], tagSwap?: string): string[] {
  if (!tagSwap || !options.includes(tagSwap) || tags.includes(tagSwap)) {
    return [...tags];
  }
  return [tagSwap, ...tags.slice(1)];
}

function isValidName(name: string): boolean {
  if (name.length > 8) {
    return false;
  }
  return !sensitiveWords.some((word) => name.includes(word));
}
