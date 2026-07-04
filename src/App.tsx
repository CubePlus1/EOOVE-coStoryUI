import { useEffect, useMemo, useState } from 'react';
import {
  BookOpenText,
  ChevronRight,
  Landmark,
  MonitorUp,
  Puzzle,
  ScrollText,
  Sparkles,
  Ticket,
  UserRoundPen,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  type Act,
  type Character,
  type JoinResult,
  type MockStoryState,
  createMockWorld,
  joinMockWorld,
  tickMockWorld,
} from './mock/story';
import {
  getPersonalStoryEntries,
  getStoryFlowEntries,
  getWallStoryEntries,
  type StoryEntry,
} from './view-model/storyEntries';

type ViewMode = 'phone' | 'wall' | 'card';
type PhonePhase = 'draw' | 'writing' | 'reveal' | 'world';
type StoryTab = 'world' | 'mine';

export function App() {
  const [view, setView] = useState<ViewMode>(() => {
    const viewParam = new URLSearchParams(window.location.search).get('view');
    return viewParam === 'phone' || viewParam === 'card' || viewParam === 'wall' ? viewParam : 'wall';
  });
  const [story, setStory] = useState<MockStoryState>(() => createMockWorld());
  const [phase, setPhase] = useState<PhonePhase>('draw');
  const [tab, setTab] = useState<StoryTab>('world');
  const [nameEdit, setNameEdit] = useState('');
  const [selectedTag, setSelectedTag] = useState('');
  const [email, setEmail] = useState('');
  const [joinResult, setJoinResult] = useState<Extract<JoinResult, { accepted: true }> | null>(null);
  const [joinError, setJoinError] = useState('');
  const [featureAct, setFeatureAct] = useState<Act | null>(null);
  const [legendFlash, setLegendFlash] = useState<Act | null>(null);

  useEffect(() => {
    const interval = window.setInterval(() => {
      if (document.hidden || phase === 'writing') {
        return;
      }
      setStory((previous) => {
        const next = cloneStory(previous);
        const previousLatest = next.acts.at(-1)?.id;
        tickMockWorld(next);
        const latest = next.acts.at(-1);
        if (latest && latest.id !== previousLatest && (latest.type === 'twist' || latest.type === 'reveal')) {
          setLegendFlash(latest);
          window.setTimeout(() => setLegendFlash(null), 3600);
        }
        return next;
      });
    }, 5600);
    return () => window.clearInterval(interval);
  }, [phase]);

  const joinedCharacter = useMemo(() => {
    if (!joinResult) {
      return null;
    }
    return story.characters.find((character) => character.charId === joinResult.charId) ?? null;
  }, [joinResult, story.characters]);
  const wallEntries = useMemo(() => getWallStoryEntries(story), [story]);
  const worldEntries = useMemo(() => getStoryFlowEntries(story), [story]);
  const personalEntries = useMemo(
    () => (joinResult ? getPersonalStoryEntries(story, joinResult.charId) : []),
    [joinResult, story],
  );

  function switchView(nextView: ViewMode) {
    setView(nextView);
    const url = new URL(window.location.href);
    url.searchParams.set('view', nextView);
    window.history.replaceState(null, '', url);
  }

  function submitJoin() {
    setJoinError('');
    setPhase('writing');
    window.setTimeout(() => {
      setStory((previous) => {
        const next = cloneStory(previous);
        const result = joinMockWorld(next, {
          templateId: next.template.templateId,
          edits: {
            name: nameEdit,
            tagSwap: selectedTag,
          },
          email,
        });
        if (!result.accepted) {
          setJoinError(result.error.message);
          setPhase('draw');
          return next;
        }
        const firstAct = next.acts.find((act) => act.id === result.firstActId) ?? null;
        setJoinResult(result);
        setFeatureAct(firstAct);
        setPhase('reveal');
        return next;
      });
    }, 900);
  }

  const modeButtons = (
    <nav className="mode-switch" aria-label="展示模式">
      <button className={view === 'phone' ? 'active' : ''} type="button" onClick={() => switchView('phone')}>
        <UserRoundPen size={17} />
        H5
      </button>
      <button className={view === 'wall' ? 'active' : ''} type="button" onClick={() => switchView('wall')}>
        <MonitorUp size={17} />
        大屏
      </button>
      <button className={view === 'card' ? 'active' : ''} type="button" onClick={() => switchView('card')}>
        <ScrollText size={17} />
        结局卡
      </button>
    </nav>
  );

  return (
    <main className="chronicle-shell">
      <div className="paper-field" aria-hidden="true" />
      {modeButtons}

      <AnimatePresence mode="wait">
        {view === 'wall' && (
          <motion.section key="wall" className="wall-stage" {...pageMotion}>
            <LegendBanner story={story} />
            <section className="wall-flow" aria-label="共享故事流">
              <div className="wall-title">
                <p className="eyebrow">EchoLog · 开放世界</p>
                <h1>所有角色围着同一个谜题越跑越偏</h1>
              </div>
              <div className="story-column">
                {wallEntries.map((entry, index) => (
                  <StoryLine entry={entry} key={entry.id} featured={index === wallEntries.length - 1} />
                ))}
              </div>
            </section>
            <ChronicleRibbon acts={story.acts} />
            <CharacterWall story={story} highlightCharId={joinResult?.charId} />
          </motion.section>
        )}

        {view === 'phone' && (
          <motion.section key="phone" className="phone-scene" {...pageMotion}>
            <div className="phone-frame">
              <LegendBanner story={story} compact />
              <AnimatePresence mode="wait">
                {phase === 'draw' && (
                  <DrawCardPage
                    email={email}
                    error={joinError}
                    nameEdit={nameEdit}
                    selectedTag={selectedTag}
                    story={story}
                    onEmailChange={setEmail}
                    onNameChange={setNameEdit}
                    onSubmit={submitJoin}
                    onTagChange={setSelectedTag}
                  />
                )}
                {phase === 'writing' && <WritingPage />}
                {phase === 'reveal' && (
                  <RevealPage
                    act={featureAct}
                    character={joinedCharacter}
                    onStay={() => setPhase('world')}
                    onWall={() => switchView('wall')}
                  />
                )}
                {phase === 'world' && (
                  <WorldPage
                    personalEntries={personalEntries}
                    tab={tab}
                    worldEntries={worldEntries}
                    onTabChange={setTab}
                  />
                )}
              </AnimatePresence>
            </div>
          </motion.section>
        )}

        {view === 'card' && (
          <motion.section key="card" className="ending-scene" {...pageMotion}>
            <article className="ending-card">
              <div className="seal">终章</div>
              <p className="eyebrow">开放世界仍在继续</p>
              <h1>{joinedCharacter?.name ?? '煎饼侠·王'}</h1>
              <p className="ending-copy">
                你把最后一张线索票塞进钟楼门缝。后来的人说,每当谜题跑偏,门缝里都会飘出一股刚出锅的葱香。
              </p>
              <div className="qr-mark">EchoLog</div>
              <button className="primary-action" type="button">
                <Ticket size={18} />
                保存长图
              </button>
            </article>
          </motion.section>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {legendFlash && (
          <motion.div className={`legend-takeover ${legendFlash.type}`} {...fadeMotion}>
            <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={springy}>
              <Sparkles size={38} />
              <h2>{legendFlash.type === 'reveal' ? '真相公告' : '传说转折'}</h2>
              <p>{legendFlash.narrative}</p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
}

function DrawCardPage({
  email,
  error,
  nameEdit,
  selectedTag,
  story,
  onEmailChange,
  onNameChange,
  onSubmit,
  onTagChange,
}: {
  email: string;
  error: string;
  nameEdit: string;
  selectedTag: string;
  story: MockStoryState;
  onEmailChange: (value: string) => void;
  onNameChange: (value: string) => void;
  onSubmit: () => void;
  onTagChange: (value: string) => void;
}) {
  return (
    <motion.div className="phone-page draw-page" key="draw" {...pageMotion}>
      <div className="card-stack">
        <motion.article className="draw-card" initial={{ rotate: -2, y: 14 }} animate={{ rotate: 0, y: 0 }} transition={springy}>
          <div className="ticket-edge">随机角色卡</div>
          <h1>{nameEdit || story.template.name}</h1>
          <p>{story.template.profile}</p>
          <div className="tag-row">
            {(selectedTag ? [selectedTag, ...story.template.tags.filter((tag) => tag !== selectedTag).slice(0, 2)] : story.template.tags).map((tag) => (
              <span key={tag}>{tag}</span>
            ))}
          </div>
        </motion.article>
      </div>

      <label className="field-line">
        改名
        <input maxLength={8} value={nameEdit} onChange={(event) => onNameChange(event.target.value)} placeholder="8字以内" />
      </label>

      <div className="tag-picker" aria-label="换性格标签">
        {story.template.tagOptions.map((tag) => (
          <button className={selectedTag === tag ? 'active' : ''} key={tag} type="button" onClick={() => onTagChange(tag)}>
            {tag}
          </button>
        ))}
      </div>

      <label className="field-line">
        邮箱
        <input value={email} onChange={(event) => onEmailChange(event.target.value)} placeholder="可选" />
      </label>

      {error && <p className="form-error">{error}</p>}
      <button className="primary-action" type="button" onClick={onSubmit}>
        <Sparkles size={18} />
        直接进入世界
      </button>
    </motion.div>
  );
}

function WritingPage() {
  return (
    <motion.div className="phone-page writing-page" key="writing" {...pageMotion}>
      <motion.div animate={{ rotate: [0, -2, 2, 0] }} transition={{ repeat: Infinity, duration: 1.4, ease: 'easeInOut' }}>
        <BookOpenText size={42} />
      </motion.div>
      <h1>世界正在把你写进去...</h1>
    </motion.div>
  );
}

function RevealPage({
  act,
  character,
  onStay,
  onWall,
}: {
  act: Act | null;
  character: Character | null;
  onStay: () => void;
  onWall: () => void;
}) {
  return (
    <motion.div className="phone-page reveal-page" key="reveal" {...pageMotion}>
      <article className="first-act">
        <p className="eyebrow">你撞上了 @煎饼侠·王 的命运</p>
        <h1>{character?.name ?? '新角色'} 已入场</h1>
        <p>{act?.narrative ?? '第一幕正在显影。'}</p>
      </article>
      <div className="action-pair">
        <button className="secondary-action" type="button" onClick={onWall}>
          <Landmark size={18} />
          抬头看大屏
        </button>
        <button className="primary-action" type="button" onClick={onStay}>
          <ChevronRight size={18} />
          留在这
        </button>
      </div>
    </motion.div>
  );
}

function WorldPage({
  personalEntries,
  tab,
  worldEntries,
  onTabChange,
}: {
  personalEntries: StoryEntry[];
  tab: StoryTab;
  worldEntries: StoryEntry[];
  onTabChange: (tab: StoryTab) => void;
}) {
  const entries = tab === 'world' ? worldEntries : personalEntries;
  return (
    <motion.div className="phone-page world-page" key="world" {...pageMotion}>
      <div className="tabs" role="tablist">
        <button className={tab === 'world' ? 'active' : ''} type="button" onClick={() => onTabChange('world')}>
          世界
        </button>
        <button className={tab === 'mine' ? 'active' : ''} type="button" onClick={() => onTabChange('mine')}>
          我的故事
        </button>
      </div>
      <div className="mobile-feed">
        {entries.map((entry) => (
          <StoryLine entry={entry} key={`${tab}-${entry.id}`} />
        ))}
      </div>
    </motion.div>
  );
}

function LegendBanner({ compact = false, story }: { compact?: boolean; story: MockStoryState }) {
  const toTwist = Math.max(0, story.world.nextTwistAt - (story.world.clueCount % story.world.nextTwistAt || story.world.nextTwistAt));
  const progress = Math.min(100, (story.world.clueCount / story.world.nextTwistAt) * 100);
  return (
    <header className={`legend-banner ${compact ? 'compact' : ''}`}>
      <div>
        <p className="eyebrow">当前传说</p>
        <h2>{story.world.legend}</h2>
      </div>
      <div className="clue-meter" aria-label={`线索进度 ${story.world.clueCount}/${story.world.nextTwistAt}`}>
        <Puzzle size={18} />
        <span>{story.world.clueCount}/{story.world.nextTwistAt}</span>
        <i>
          <b style={{ width: `${progress}%` }} />
        </i>
        <small>{toTwist === 0 ? '转折临界' : `差${toTwist}条转折`}</small>
      </div>
    </header>
  );
}

function StoryLine({ entry, featured = false }: { entry: StoryEntry; featured?: boolean }) {
  return (
    <motion.article className={`story-line ${entry.type} ${featured ? 'featured' : ''}`} layout initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }}>
      <strong>{entry.title}</strong>
      <p>{entry.text}</p>
      <small>{entry.chronicle}</small>
    </motion.article>
  );
}

function ChronicleRibbon({ acts }: { acts: Act[] }) {
  const lines = [...acts.slice(-8), ...acts.slice(-8)];
  return (
    <section className="chronicle-ribbon" aria-label="EchoLog 事件流">
      <div>
        {lines.map((act, index) => (
          <span key={`${act.id}-${index}`}>{act.chronicle}</span>
        ))}
      </div>
    </section>
  );
}

function CharacterWall({ highlightCharId, story }: { highlightCharId?: string; story: MockStoryState }) {
  return (
    <section className="character-wall" aria-label="角色卡墙">
      {story.characters.map((character, index) => (
        <motion.article
          className={`${character.status === 'active' ? '' : 'ended'} ${character.charId === highlightCharId ? 'newcomer' : ''}`}
          key={character.charId}
          initial={{ opacity: 0, y: 22, scale: 0.92 }}
          animate={{ opacity: 1, y: 0, scale: character.charId === highlightCharId ? 1.08 : 1 }}
          transition={{ delay: index * 0.05, duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
        >
          <span>{character.name.slice(0, 1)}</span>
          <strong>{character.name}</strong>
          <small>{character.tags.slice(0, 2).join(' / ')}</small>
        </motion.article>
      ))}
    </section>
  );
}

function cloneStory(story: MockStoryState): MockStoryState {
  return {
    ...story,
    world: { ...story.world },
    template: {
      ...story.template,
      tags: [...story.template.tags],
      tagOptions: [...story.template.tagOptions],
    },
    acts: story.acts.map((act) => ({ ...act, involved: [...act.involved] })),
    characters: story.characters.map((character) => ({
      ...character,
      tags: [...character.tags],
    })),
  };
}

const pageMotion = {
  initial: { opacity: 0, y: 20 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -14 },
  transition: { duration: 0.42, ease: [0.16, 1, 0.3, 1] },
} as const;

const fadeMotion = {
  initial: { opacity: 0 },
  animate: { opacity: 1 },
  exit: { opacity: 0 },
  transition: { duration: 0.28 },
} as const;

const springy = { duration: 0.7, ease: [0.16, 1, 0.3, 1] } as const;
