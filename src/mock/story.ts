export type ActType = 'act' | 'twist' | 'reveal' | 'beat';

export interface WorldState {
  legend: string;
  clueCount: number;
  nextTwistAt: number;
  nextRevealAt: number;
  actSeq: number;
}

export interface TemplateCard {
  templateId: string;
  name: string;
  profile: string;
  tags: string[];
  tagOptions: string[];
}

export interface Act {
  id: number;
  seq: number;
  type: ActType;
  narrative: string;
  chronicle: string;
  involved: string[];
  importance: number;
}

export interface Character {
  charId: string;
  name: string;
  profile: string;
  tags: string[];
  type: 'human' | 'ai';
  status: 'active' | 'leaving' | 'ended';
  lastSeenAct: number;
}

export interface MockStoryState {
  world: WorldState;
  template: TemplateCard;
  acts: Act[];
  characters: Character[];
  nextActId: number;
  nextCharacterId: number;
  legendIndex: number;
}

export interface JoinInput {
  templateId: string;
  edits?: {
    name?: string;
    tagSwap?: string;
  };
  email?: string;
}

export type JoinResult =
  | {
      accepted: true;
      charId: string;
      name: string;
      profile: string;
      tags: string[];
      firstActId: number;
    }
  | {
      accepted: false;
      error: {
        code: 'REJECTED';
        message: string;
      };
    };

const TWIST_AT = 8;
const REVEAL_AT = 20;
const rejectedName = '这个名字被世界吞掉了,换一个吧';
const sensitiveWords = ['暴力', '杀', '死', '血', '仇'];

const legends = [
  {
    text: '昨夜,镇上所有的钟停在了同一秒。',
    twist: '后来大家才发现,停住的不是钟,而是每个人藏起来的一句实话。',
    reveal: '真相揭开:钟匠把全镇的秘密拧进发条,只为让迟到的道歉赶上今天。',
  },
  {
    text: '井底每天早晨都会准时寄出一封空白信。',
    twist: '后来大家才发现,空白信遇到撒谎的人就会长出字。',
    reveal: '真相揭开:井底住着一台旧打印机,它只会打印被大家假装忘记的愿望。',
  },
  {
    text: '集市上所有糖葫芦都指向北方。',
    twist: '后来大家才发现,北方不是方向,是一位从没付钱的客人。',
    reveal: '真相揭开:糖衣里封着失物招领处的罗盘,它想把每个人带回丢东西的那天。',
  },
];

export function createMockWorld(override: Partial<WorldState> = {}): MockStoryState {
  const world: WorldState = {
    legend: legends[0].text,
    clueCount: 5,
    nextTwistAt: TWIST_AT,
    nextRevealAt: REVEAL_AT,
    actSeq: 137,
    ...override,
  };

  return {
    world,
    template: {
      templateId: 'tpl_tea_umbrella',
      name: '纸伞阿茶',
      profile: '总说自己只是路过,但每次路过都会顺手拆掉一个谜团。',
      tags: ['嘴快', '护短', '怕冷'],
      tagOptions: ['嘴快', '护短', '怕冷', '嘴硬', '会装', '爱捡破烂'],
    },
    acts: [
      {
        id: 135,
        seq: 135,
        type: 'act',
        narrative: '煎饼侠·王在钟楼下发现一只倒走的麻雀,它每退一步,地砖就吐出一枚昨天的瓜子壳。',
        chronicle: '钟楼下出现倒走麻雀。',
        involved: ['c_01'],
        importance: 4,
      },
      {
        id: 136,
        seq: 136,
        type: 'beat',
        narrative: '小满把停摆的怀表泡进豆浆,表针竟然开始指向每个正在憋笑的人。',
        chronicle: '豆浆让怀表重新发声。',
        involved: ['c_02', 'c_03'],
        importance: 3,
      },
      {
        id: 137,
        seq: 137,
        type: 'act',
        narrative: '星图修士宣布所有钟声都押错了韵,于是全镇钟楼被迫临时参加诗歌朗诵。',
        chronicle: '钟楼被卷入诗歌朗诵。',
        involved: ['c_04'],
        importance: 4,
      },
    ],
    characters: [
      {
        charId: 'c_01',
        name: '煎饼侠·王',
        profile: '把摊饼铲当祖传法器,坚称所有谜题都能加葱解决。',
        tags: ['莽', '馋', '讲义气'],
        type: 'human',
        status: 'active',
        lastSeenAct: 135,
      },
      {
        charId: 'c_02',
        name: '小满',
        profile: '全镇最年轻的钟表修理工,但只修不准的表。',
        tags: ['轴', '手巧', '嘴硬'],
        type: 'ai',
        status: 'active',
        lastSeenAct: 136,
      },
      {
        charId: 'c_03',
        name: '梅老板',
        profile: '豆浆摊老板,能从泡沫形状判断今天谁会迟到。',
        tags: ['稳', '八卦', '会装'],
        type: 'human',
        status: 'active',
        lastSeenAct: 136,
      },
      {
        charId: 'c_04',
        name: '星图修士',
        profile: '把星图画在账本背面,欠账从不还,预言倒是很准。',
        tags: ['神秘', '欠账', '认真'],
        type: 'ai',
        status: 'active',
        lastSeenAct: 137,
      },
    ],
    nextActId: 140,
    nextCharacterId: 5,
    legendIndex: 0,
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
    profile: world.template.profile,
    tags,
    type: 'human',
    status: 'active',
    lastSeenAct: world.world.actSeq,
  };
  world.characters.push(character);
  const act = appendAct(world, {
    type: 'act',
    narrative: `${character.name}一脚踩进${world.world.legend}的传闻里,刚抬头就撞上了@煎饼侠·王的命运。两人决定先把停住的钟当成煎饼模具研究一下。`,
    chronicle: `${character.name}入场,钟声多出一枚脚印。`,
    involved: [charId],
    importance: 4,
  });
  character.lastSeenAct = act.seq;
  advanceClue(world, [charId]);

  return {
    accepted: true,
    charId,
    name: character.name,
    profile: character.profile,
    tags,
    firstActId: act.id,
  };
}

export function tickMockWorld(world: MockStoryState, hint = '风把一张没有署名的收据吹到钟楼门口。'): void {
  const involved = pickColdCharacters(world, 3).map((character) => character.charId);
  appendAct(world, {
    type: 'beat',
    narrative: `${involved.map((id) => characterName(world, id)).join('、')}撞见了新线索: ${hint} 他们围着“${world.world.legend}”争了半天,最后一致认为先找个会修锅的人。`,
    chronicle: `节拍幕: ${hint}`,
    involved,
    importance: 3,
  });
  advanceClue(world, involved);
}

function appendAct(
  world: MockStoryState,
  act: Omit<Act, 'id' | 'seq'>,
): Act {
  world.world.actSeq += 1;
  const created: Act = {
    id: world.nextActId,
    seq: world.world.actSeq,
    ...act,
  };
  world.nextActId += 1;
  world.acts.push(created);
  for (const charId of created.involved) {
    const character = world.characters.find((item) => item.charId === charId);
    if (character) {
      character.lastSeenAct = created.seq;
    }
  }
  return created;
}

function advanceClue(world: MockStoryState, involved: string[]): void {
  world.world.clueCount += 1;
  const legend = legends[world.legendIndex % legends.length];
  if (world.world.clueCount === REVEAL_AT) {
    appendAct(world, {
      type: 'reveal',
      narrative: legend.reveal,
      chronicle: '真相公告贴满钟楼。',
      involved,
      importance: 5,
    });
    world.legendIndex = (world.legendIndex + 1) % legends.length;
    world.world.legend = legends[world.legendIndex].text;
    world.world.clueCount = 0;
    return;
  }

  if (world.world.clueCount % TWIST_AT === 0) {
    world.world.legend = legend.twist;
    appendAct(world, {
      type: 'twist',
      narrative: `${legend.twist} ${involved.map((id) => characterName(world, id)).join('、')}同时假装早就知道。`,
      chronicle: '传说转折,谜题换了个姿势。',
      involved,
      importance: 5,
    });
  }
}

function pickColdCharacters(world: MockStoryState, count: number): Character[] {
  return [...world.characters]
    .filter((character) => character.status === 'active')
    .sort((left, right) => left.lastSeenAct - right.lastSeenAct)
    .slice(0, count);
}

function characterName(world: MockStoryState, charId: string): string {
  return world.characters.find((character) => character.charId === charId)?.name ?? charId;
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
