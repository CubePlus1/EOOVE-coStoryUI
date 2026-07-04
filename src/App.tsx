import { useEffect, useMemo, useRef, useState } from 'react';
import { MonitorUp, ScrollText, Stamp, UserRoundPen } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  type BatchView,
  type Character,
  type JoinResult,
  type MockStoryState,
  type RepairRule,
  type RepairStory,
  createMockWorld,
  getBatchStatus,
  joinMockWorld,
  tickMockWorld,
} from './mock/story';
import { getRepairLedger } from './view-model/storyEntries';

type ViewMode = 'phone' | 'screen' | 'card';
type PhonePhase = 'draw' | 'gathering' | 'story';

const brandTitle = 'EchoLog';
const brandSub = 'Cosmic Repair Log';

export interface BookPage {
  kind: 'title' | 'segment' | 'rule';
  lines: string[];
  storyId: number;
}

export function App() {
  const [view, setView] = useState<ViewMode>(() => initialViewMode());
  const [story, setStory] = useState<MockStoryState>(() => createMockWorld());
  const [phase, setPhase] = useState<PhonePhase>('draw');
  const [nameEdit, setNameEdit] = useState('');
  const [selectedTag, setSelectedTag] = useState('');
  const [quirkEdit, setQuirkEdit] = useState('');
  const [email, setEmail] = useState('');
  const [joinResult, setJoinResult] = useState<Extract<JoinResult, { accepted: true }> | null>(null);
  const [joinError, setJoinError] = useState('');

  const ledger = useMemo(() => getRepairLedger(story), [story]);
  const batch = useMemo(() => (
    joinResult ? getBatchStatus(story, joinResult.batchId) : null
  ), [joinResult, story]);
  const joinedCharacter = joinResult
    ? story.characters.find((character) => character.charId === joinResult.charId) ?? null
    : null;
  const joinedStory = batch?.storyId
    ? story.stories.find((item) => item.id === batch.storyId) ?? null
    : null;

  useEffect(() => {
    const interval = window.setInterval(() => {
      if (document.hidden) {
        return;
      }
      setStory((previous) => {
        const next = cloneStory(previous);
        tickMockWorld(next, 6);
        return next;
      });
    }, 6000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    if (phase === 'gathering' && batch?.status === 'done') {
      setPhase('story');
    }
  }, [batch?.status, phase]);

  function switchView(nextView: ViewMode) {
    setView(nextView);
    if (nextView === 'screen') {
      window.location.hash = '#/screen';
      window.localStorage.setItem('echolog_view', 'screen');
      return;
    }
    window.localStorage.setItem('echolog_view', nextView);
    window.history.replaceState(null, '', window.location.pathname + window.location.search);
  }

  function submitJoin() {
    setJoinError('');
    setStory((previous) => {
      const next = cloneStory(previous);
      const result = joinMockWorld(next, {
        templateId: next.template.templateId,
        edits: { name: nameEdit, tagSwap: selectedTag, quirk: quirkEdit },
        email,
      });
      if (!result.accepted) {
        setJoinError(result.error.message);
        setPhase('draw');
        return next;
      }
      setJoinResult(result);
      setPhase('gathering');
      return next;
    });
  }

  return (
    <main className="echolog-shell">
      <ModeSwitch view={view} onSwitch={switchView} />
      {view === 'phone' && (
        <PhoneFlow
          batch={batch}
          email={email}
          error={joinError}
          joinedStory={joinedStory}
          ledger={ledger}
          nameEdit={nameEdit}
          phase={phase}
          quirkEdit={quirkEdit}
          selectedTag={selectedTag}
          story={story}
          onEmailChange={setEmail}
          onNameChange={setNameEdit}
          onQuirkChange={setQuirkEdit}
          onScreen={() => switchView('screen')}
          onSubmit={submitJoin}
          onTagChange={setSelectedTag}
        />
      )}
      {view === 'screen' && <RepairScreen story={story} />}
      {view === 'card' && <FinaleCard character={joinedCharacter} story={story} />}
    </main>
  );
}

function initialViewMode(): ViewMode {
  if (window.location.hash === '#/screen') {
    return 'screen';
  }
  const stored = window.localStorage.getItem('echolog_view');
  return stored === 'screen' || stored === 'card' ? stored : 'phone';
}

function ModeSwitch({ onSwitch, view }: { onSwitch: (view: ViewMode) => void; view: ViewMode }) {
  return (
    <nav className="mode-switch" aria-label="展示模式">
      <button className={view === 'phone' ? 'active' : ''} type="button" onClick={() => onSwitch('phone')}>
        <UserRoundPen size={17} />
        抽卡
      </button>
      <button className={view === 'screen' ? 'active' : ''} type="button" onClick={() => onSwitch('screen')}>
        <MonitorUp size={17} />
        大屏
      </button>
      <button className={view === 'card' ? 'active' : ''} type="button" onClick={() => onSwitch('card')}>
        <ScrollText size={17} />
        终幕票
      </button>
    </nav>
  );
}

function PhoneFlow({
  batch,
  email,
  error,
  joinedStory,
  ledger,
  nameEdit,
  phase,
  quirkEdit,
  selectedTag,
  story,
  onEmailChange,
  onNameChange,
  onQuirkChange,
  onScreen,
  onSubmit,
  onTagChange,
}: {
  batch: BatchView | null;
  email: string;
  error: string;
  joinedStory: RepairStory | null;
  ledger: ReturnType<typeof getRepairLedger>;
  nameEdit: string;
  phase: PhonePhase;
  quirkEdit: string;
  selectedTag: string;
  story: MockStoryState;
  onEmailChange: (value: string) => void;
  onNameChange: (value: string) => void;
  onQuirkChange: (value: string) => void;
  onScreen: () => void;
  onSubmit: () => void;
  onTagChange: (value: string) => void;
}) {
  const template = story.template;
  return (
    <section className="phone-stage">
      <AnimatePresence mode="wait">
        {phase === 'draw' && (
          <motion.div className="phone-scroll draw-card" key="draw" {...pageMotion}>
            <div className="phone-kicker">{brandTitle} · 宇宙临时维修区</div>
            <h1>{nameEdit || template.name}</h1>
            <p>{template.origin} / {template.profile}</p>
            <div className="tag-row">
              {(selectedTag ? [selectedTag, ...template.tags.filter((tag) => tag !== selectedTag).slice(0, 2)] : template.tags).map((tag) => (
                <span key={tag}>{tag}</span>
              ))}
            </div>
            <label>
              改名
              <input maxLength={8} value={nameEdit} onChange={(event) => onNameChange(event.target.value)} placeholder="8字以内" />
            </label>
            <label>
              怪癖
              <input maxLength={18} value={quirkEdit} onChange={(event) => onQuirkChange(event.target.value)} placeholder={template.quirk} />
            </label>
            <div className="tag-picker" aria-label="换性格标签">
              {template.tagOptions.map((tag) => (
                <button className={selectedTag === tag ? 'active' : ''} key={tag} type="button" onClick={() => onTagChange(tag)}>
                  {tag}
                </button>
              ))}
            </div>
            <label>
              邮箱
              <input value={email} onChange={(event) => onEmailChange(event.target.value)} placeholder="可选" />
            </label>
            <RepairTicker ledger={ledger} />
            {error && <p className="form-error">{error}</p>}
            <button className="open-book inline" type="button" onClick={onSubmit}>
              <span className="open-book-seal">入</span>
              <span className="open-book-text">进入维修区</span>
            </button>
            <button className="screen-hint" type="button" onClick={onScreen}>
              展示大屏? 点此进入
            </button>
          </motion.div>
        )}
        {phase === 'gathering' && (
          <motion.div className="phone-scroll gathering-card" key="gathering" {...pageMotion}>
            <div className="phone-kicker">集结窗口</div>
            <h1>{batch?.countdown ?? 45}s</h1>
            <p>维修区正在等同行者到齐。未满员时,AI 居民会准点补位。</p>
            <CompanionList members={batch?.members ?? []} />
            <div className="gold-thread" aria-hidden="true" />
          </motion.div>
        )}
        {phase === 'story' && (
          <motion.div className="phone-scroll story-card" key="story" {...pageMotion}>
            <div className="phone-kicker">修复报告</div>
            <h1>{joinedStory?.incident ?? '故事正在补写'}</h1>
            <div className="story-segments">
              {(joinedStory?.segments ?? []).map((segment) => (
                <p className={segment.focusCharIds.some((charId) => batch?.members.some((member) => member.charId === charId && member.type === 'human')) ? 'highlight' : ''} key={segment.text}>
                  {segment.text}
                </p>
              ))}
            </div>
            <div className="rule-card">
              <span>新宇宙规则</span>
              <strong>{joinedStory?.rule ?? ledger.latestRule}</strong>
            </div>
            <button className="nav-btn strong" type="button" onClick={onScreen}>
              看大屏找你的印章
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}

function RepairTicker({ ledger }: { ledger: ReturnType<typeof getRepairLedger> }) {
  return (
    <div className="repair-ticker">
      <span>已修复 {ledger.repaired} / {ledger.total} 处</span>
      <strong>{ledger.latestRule}</strong>
    </div>
  );
}

function CompanionList({ members }: { members: BatchView['members'] }) {
  return (
    <div className="companion-list">
      {members.map((member) => (
        <article key={member.charId}>
          <span className="stamp-mini">{member.name.slice(0, 1)}</span>
          <div>
            <strong>{member.name}</strong>
            <p>{member.origin} · {member.type === 'human' ? '真人' : 'AI居民'}</p>
          </div>
        </article>
      ))}
    </div>
  );
}

function RepairScreen({ story }: { story: MockStoryState }) {
  const [flipped, setFlipped] = useState(0);
  const bookRef = useRef<HTMLDivElement | null>(null);
  const ledger = getRepairLedger(story);
  const pages = useMemo(() => buildBookPages(story.stories, story.rules), [story.rules, story.stories]);
  const sheetCount = Math.ceil(pages.length / 2);
  const currentFace = Math.min(flipped * 2, Math.max(0, pages.length - 1));

  useEffect(() => {
    if (flipped > sheetCount) {
      setFlipped(sheetCount);
    }
  }, [flipped, sheetCount]);

  useEffect(() => {
    const interval = window.setInterval(() => {
      setFlipped((value) => (sheetCount <= 1 ? 0 : (value + 1) % (sheetCount + 1)));
    }, 5200);
    return () => window.clearInterval(interval);
  }, [sheetCount]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'ArrowRight' || event.key === 'PageDown' || event.key === ' ') {
        event.preventDefault();
        setFlipped((value) => clampBookSheet(value + 1, sheetCount));
      }
      if (event.key === 'ArrowLeft' || event.key === 'PageUp') {
        event.preventDefault();
        setFlipped((value) => clampBookSheet(value - 1, sheetCount));
      }
      if (event.key === 'Home') {
        setFlipped(0);
      }
      if (event.key === 'End') {
        setFlipped(sheetCount);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [sheetCount]);

  function flipTo(target: number) {
    setFlipped(clampBookSheet(target, sheetCount));
  }

  function handlePointerMove(event: React.PointerEvent<HTMLDivElement>) {
    if (event.pointerType === 'touch' || !bookRef.current) {
      return;
    }
    const tilt = screenBookTilt(event.clientX, event.clientY, window.innerWidth, window.innerHeight);
    bookRef.current.style.setProperty('--tiltY', `${tilt.tiltY}deg`);
    bookRef.current.style.setProperty('--tiltX', `${tilt.tiltX}deg`);
  }

  return (
    <section className={`repair-screen ${ledger.isFinale ? 'finale' : ''}`}>
      <header className="screen-head">
        <div>
          <p>{brandSub}</p>
          <h1>{ledger.isFinale ? '终幕修复完成' : '宇宙临时维修区'}</h1>
        </div>
        <RepairTicker ledger={ledger} />
      </header>
      <div className="screen-book-layout">
        <section className="screen-book-scene" aria-label="EchoLog 自动书写书籍">
          <div
            className="screen-book"
            ref={bookRef}
            onPointerMove={handlePointerMove}
            onWheel={(event) => {
              if (Math.abs(event.deltaY) < 12 && Math.abs(event.deltaX) < 12) {
                return;
              }
              event.deltaY > 0 || event.deltaX > 0 ? flipTo(flipped + 1) : flipTo(flipped - 1);
            }}
          >
            <div className="screen-book-spine" aria-hidden="true" />
            <div className="screen-book-edge left" aria-hidden="true" />
            <div className="screen-book-edge right" aria-hidden="true" />
            <div className="screen-pages">
              {Array.from({ length: sheetCount }, (_, index) => (
                <ScreenSheet
                  back={pages[index * 2 + 1]}
                  current={flipped}
                  flipped={index < flipped}
                  front={pages[index * 2]}
                  index={index}
                  key={index}
                  total={sheetCount}
                />
              ))}
            </div>
            <button
              aria-label="前页"
              className="book-hit-zone prev"
              disabled={flipped === 0}
              type="button"
              onClick={() => flipTo(flipped - 1)}
            />
            <button
              aria-label="后页"
              className="book-hit-zone next"
              disabled={flipped === sheetCount}
              type="button"
              onClick={() => flipTo(flipped + 1)}
            />
          </div>
          <div className="screen-book-controls">
            <button disabled={flipped === 0} type="button" onClick={() => flipTo(flipped - 1)}>前页</button>
            <span>{flipped} / {sheetCount} 张</span>
            <button disabled={flipped === sheetCount} type="button" onClick={() => flipTo(flipped + 1)}>后页</button>
          </div>
        </section>
        <aside className="rule-ledger">
          <div className="ledger-title">朱批规则账本</div>
          {ledger.rules.map((rule) => (
            <p key={rule.id}>{rule.text}</p>
          ))}
        </aside>
      </div>
      <footer className="screen-foot">
        <span>文字持续书写 · 满页自动翻页 · 当前面 {currentFace + 1} / {Math.max(pages.length, 1)}</span>
      </footer>
    </section>
  );
}

function ScreenSheet({ back, current, flipped, front, index, total }: {
  back?: BookPage;
  current: number;
  flipped: boolean;
  front?: BookPage;
  index: number;
  total: number;
}) {
  const zIndex = flipped ? index + 1 : total - index;
  const depth = sheetDepth(index, current);
  return (
    <div
      className={`screen-sheet ${flipped ? 'flipped' : ''}`}
      style={{ zIndex, '--sheet-depth': `${depth}px` } as React.CSSProperties}
    >
      <BookLeaf page={front} side="front" />
      <BookLeaf page={back} side="back" />
    </div>
  );
}

function BookLeaf({ page, side }: { page?: BookPage; side: 'front' | 'back' }) {
  return (
    <article className={`book-leaf-screen ${side}`}>
      {page ? (
        <motion.div className="book-writing" key={`${page.storyId}-${page.kind}-${page.lines.join('')}`} initial="hidden" animate="show">
          <div className="report-label">
            {page.kind === 'rule' ? '朱批' : `修复报告 ${page.storyId}`}
          </div>
          {page.lines.map((line, index) => (
            <motion.p
              custom={index}
              key={`${line}-${index}`}
              variants={{
                hidden: { opacity: 0, clipPath: 'inset(0 100% 0 0)' },
                show: (lineIndex: number) => ({
                  opacity: 1,
                  clipPath: 'inset(0 0% 0 0)',
                  transition: { delay: lineIndex * 0.36, duration: 0.82, ease: [0.16, 1, 0.3, 1] },
                }),
              }}
            >
              {line}
            </motion.p>
          ))}
        </motion.div>
      ) : (
        <div className="book-writing empty" />
      )}
    </article>
  );
}

function FinaleCard({ character, story }: { character: Character | null; story: MockStoryState }) {
  const ledger = getRepairLedger(story);
  return (
    <section className="ending-scene">
      <article className="ending-card">
        <span className="stage-seal">E</span>
        <p className="phone-kicker">EchoLog Finale Ticket</p>
        <h1>{character?.name ?? '维修区访客'}</h1>
        <p>你参与的修复被写入卷尾。所有规则互相作证:宇宙故障由到场者共同造成,也由共同创作完成修复。</p>
        <div className="rule-card">
          <span>当前进度</span>
          <strong>{ledger.repaired} / {ledger.total}</strong>
        </div>
        <div className="qr-mark"><Stamp size={26} /> EchoLog</div>
      </article>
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
    characters: story.characters.map((character) => ({ ...character, tags: [...character.tags] })),
    rules: story.rules.map((rule) => ({ ...rule })),
    stories: story.stories.map((entry) => ({
      ...entry,
      members: entry.members.map((member) => ({ ...member })),
      segments: entry.segments.map((segment) => ({ ...segment, focusCharIds: [...segment.focusCharIds] })),
      personal: { ...entry.personal },
    })),
    batches: story.batches.map((batch) => ({ ...batch, members: [...batch.members] })),
  };
}

export function buildBookPages(stories: RepairStory[], rules: RepairRule[], maxChars = 112): BookPage[] {
  const pages: BookPage[] = [];
  for (const story of stories) {
    pages.push({
      kind: 'title',
      storyId: story.id,
      lines: [`修复报告 ${story.id}`, story.incident],
    });
    for (const segment of story.segments) {
      for (const chunk of chunkText(segment.text, maxChars)) {
        pages.push({
          kind: 'segment',
          storyId: story.id,
          lines: [chunk],
        });
      }
    }
    pages.push({
      kind: 'rule',
      storyId: story.id,
      lines: ['新宇宙规则', story.rule],
    });
  }
  const latestRules = rules.slice(-3);
  if (latestRules.length > 0) {
    pages.push({
      kind: 'rule',
      storyId: stories.at(-1)?.id ?? 0,
      lines: ['规则账本', ...latestRules.map((rule) => rule.text)],
    });
  }
  return pages;
}

export function clampBookSheet(target: number, sheetCount: number): number {
  return Math.max(0, Math.min(sheetCount, target));
}

export function sheetDepth(index: number, current: number): number {
  const distance = Math.abs(index - current);
  return distance === 0 ? 0 : distance * -0.55;
}

export function screenBookTilt(clientX: number, clientY: number, width: number, height: number): { tiltX: number; tiltY: number } {
  const nx = clientX / width - 0.5;
  const ny = clientY / height - 0.5;
  return {
    tiltY: nx * 14,
    tiltX: 8 - ny * 10,
  };
}

function chunkText(text: string, maxChars: number): string[] {
  const chunks: string[] = [];
  for (let index = 0; index < text.length; index += maxChars) {
    chunks.push(text.slice(index, index + maxChars));
  }
  return chunks.length > 0 ? chunks : [''];
}

const pageMotion = {
  initial: { opacity: 0, y: 20 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -14 },
  transition: { duration: 0.42, ease: [0.16, 1, 0.3, 1] },
} as const;
