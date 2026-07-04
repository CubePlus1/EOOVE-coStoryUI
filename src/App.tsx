import { useEffect, useMemo, useRef, useState } from 'react';
import { BookOpenText, ChevronLeft, ChevronRight, ScrollText, Sparkles, UserRoundPen } from 'lucide-react';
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

type ViewMode = 'book' | 'phone' | 'card';
type PhonePhase = 'draw' | 'writing' | 'reveal';
type Face =
  | { type: 'plate'; title: string; sub: string; epigraph: string }
  | { type: 'legend'; legend: string; clueCount: number; nextTwistAt: number; nextRevealAt: number }
  | { type: 'template'; character: MockStoryState['template'] }
  | { type: 'entry'; act: Act; folio: number; names: string }
  | { type: 'cast'; characters: Character[] }
  | { type: 'ending'; title: string; text: string }
  | { type: 'blank' };

const brandTitle = 'EchoLog';
const brandSub = 'Every echo becomes a page';

export function App() {
  const [view, setView] = useState<ViewMode>(() => {
    const viewParam = new URLSearchParams(window.location.search).get('view');
    return viewParam === 'phone' || viewParam === 'card' || viewParam === 'book' || viewParam === 'wall' ? (viewParam === 'wall' ? 'book' : viewParam) : 'book';
  });
  const [story, setStory] = useState<MockStoryState>(() => createMockWorld());
  const [opened, setOpened] = useState(false);
  const [flipped, setFlipped] = useState(0);
  const [phase, setPhase] = useState<PhonePhase>('draw');
  const [nameEdit, setNameEdit] = useState('');
  const [selectedTag, setSelectedTag] = useState('');
  const [email, setEmail] = useState('');
  const [joinResult, setJoinResult] = useState<Extract<JoinResult, { accepted: true }> | null>(null);
  const [joinError, setJoinError] = useState('');
  const [featureAct, setFeatureAct] = useState<Act | null>(null);
  const dragStartX = useRef<number | null>(null);
  const bookRef = useRef<HTMLDivElement | null>(null);
  const dustRef = useRef<HTMLCanvasElement | null>(null);

  const faces = useMemo(() => buildFaces(story), [story]);
  const sheetCount = faces.length / 2;
  const currentFace = flipped * 2;
  const activeSection = activeTimelineIndex(faces, currentFace);
  const joinedCharacter = joinResult
    ? story.characters.find((character) => character.charId === joinResult.charId) ?? null
    : null;

  useEffect(() => {
    const interval = window.setInterval(() => {
      if (document.hidden) {
        return;
      }
      setStory((previous) => {
        const next = cloneStory(previous);
        tickMockWorld(next);
        return next;
      });
    }, 6500);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    setFlipped((value) => Math.min(value, sheetCount));
  }, [sheetCount]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (view !== 'book' || !opened) {
        return;
      }
      if (event.key === 'ArrowRight' || event.key === ' ' || event.key === 'PageDown') {
        event.preventDefault();
        flipTo(flipped + 1);
      }
      if (event.key === 'ArrowLeft' || event.key === 'PageUp') {
        event.preventDefault();
        flipTo(flipped - 1);
      }
      if (event.key === 'Home') {
        flipTo(0);
      }
      if (event.key === 'End') {
        flipTo(sheetCount);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [flipped, opened, sheetCount, view]);

  useEffect(() => {
    setupDust(dustRef.current);
  }, []);

  function switchView(nextView: ViewMode) {
    setView(nextView);
    const url = new URL(window.location.href);
    url.searchParams.set('view', nextView);
    window.history.replaceState(null, '', url);
  }

  function flipTo(target: number) {
    setFlipped(Math.max(0, Math.min(sheetCount, target)));
  }

  function openBook() {
    setOpened(true);
    window.setTimeout(() => flipTo(1), 550);
  }

  function submitJoin() {
    setJoinError('');
    setPhase('writing');
    window.setTimeout(() => {
      setStory((previous) => {
        const next = cloneStory(previous);
        const result = joinMockWorld(next, {
          templateId: next.template.templateId,
          edits: { name: nameEdit, tagSwap: selectedTag },
          email,
        });
        if (!result.accepted) {
          setJoinError(result.error.message);
          setPhase('draw');
          return next;
        }
        setJoinResult(result);
        setFeatureAct(next.acts.find((act) => act.id === result.firstActId) ?? null);
        setPhase('reveal');
        setOpened(true);
        setFlipped(Math.max(2, Math.ceil((next.acts.length + 2) / 2)));
        return next;
      });
    }, 850);
  }

  function handlePointerMove(event: React.PointerEvent<HTMLDivElement>) {
    if (event.pointerType === 'touch' || !bookRef.current) {
      return;
    }
    const nx = event.clientX / window.innerWidth - 0.5;
    const ny = event.clientY / window.innerHeight - 0.5;
    bookRef.current.style.setProperty('--tiltY', `${nx * 14}deg`);
    bookRef.current.style.setProperty('--tiltX', `${8 - ny * 10}deg`);
  }

  function handleWheel(event: React.WheelEvent<HTMLElement>) {
    if (Math.abs(event.deltaY) < 12 && Math.abs(event.deltaX) < 12) {
      return;
    }
    event.deltaY > 0 || event.deltaX > 0 ? flipTo(flipped + 1) : flipTo(flipped - 1);
  }

  function handlePointerUp(event: React.PointerEvent<HTMLElement>) {
    if (dragStartX.current === null) {
      return;
    }
    const delta = event.clientX - dragStartX.current;
    dragStartX.current = null;
    if (Math.abs(delta) < 50) {
      return;
    }
    delta < 0 ? flipTo(flipped + 1) : flipTo(flipped - 1);
  }

  return (
    <main className="liunianzhi-shell">
      <canvas id="dust" ref={dustRef} aria-hidden="true" />
      <ModeSwitch view={view} onSwitch={switchView} />

      <AnimatePresence>
        {view === 'book' && !opened && (
          <motion.section className="prologue" key="prologue" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div className="prologue-inner">
              <h1 className="prologue-title">{brandTitle}</h1>
              <p className="prologue-sub">{brandSub}</p>
              <p className="prologue-epigraph">同一个谜题,被所有角色翻成不同的回声。</p>
              <button className="open-book" type="button" onClick={openBook}>
                <span className="open-book-seal">启</span>
                <span className="open-book-text">打开 EchoLog</span>
              </button>
            </div>
          </motion.section>
        )}
      </AnimatePresence>

      {view === 'book' && opened && (
        <section className="stage">
          <header className="stage-head">
            <div className="stage-brand">
              <span className="stage-seal">E</span>
              <div>
                <h2>{brandTitle}</h2>
                <p>{story.world.legend}</p>
              </div>
            </div>
            <div className="stage-meta">
              <span>{flipped} / {sheetCount} sheets</span>
              <span className="live-dot" title="EchoLog live" />
            </div>
          </header>

          <section
            className="book-scene"
            aria-label="EchoLog 3D book"
            onPointerMove={handlePointerMove}
            onPointerDown={(event) => {
              dragStartX.current = event.clientX;
            }}
            onPointerUp={handlePointerUp}
            onWheel={handleWheel}
          >
            <div className="book" ref={bookRef}>
              <div className="book-spine" aria-hidden="true" />
              <div className="book-edge-left" aria-hidden="true" />
              <div className="book-edge-right" aria-hidden="true" />
              <div className="pages">
                {Array.from({ length: sheetCount }, (_, index) => (
                  <Sheet
                    back={faces[index * 2 + 1]}
                    flipped={index < flipped}
                    front={faces[index * 2]}
                    index={index}
                    key={index}
                    total={sheetCount}
                  />
                ))}
              </div>
            </div>
          </section>

          <BookControls
            activeIndex={activeSection}
            faces={faces}
            flipped={flipped}
            onFlip={flipTo}
            sheetCount={sheetCount}
          />
        </section>
      )}

      {view === 'phone' && (
        <PhoneJoin
          email={email}
          error={joinError}
          featureAct={featureAct}
          nameEdit={nameEdit}
          phase={phase}
          selectedTag={selectedTag}
          story={story}
          onEmailChange={setEmail}
          onNameChange={setNameEdit}
          onOpenBook={() => switchView('book')}
          onSubmit={submitJoin}
          onTagChange={setSelectedTag}
        />
      )}

      {view === 'card' && (
        <EndingCard character={joinedCharacter} />
      )}
    </main>
  );
}

function ModeSwitch({ onSwitch, view }: { onSwitch: (view: ViewMode) => void; view: ViewMode }) {
  return (
    <nav className="mode-switch" aria-label="展示模式">
      <button className={view === 'book' ? 'active' : ''} type="button" onClick={() => onSwitch('book')}>
        <BookOpenText size={17} />
        卷册
      </button>
      <button className={view === 'phone' ? 'active' : ''} type="button" onClick={() => onSwitch('phone')}>
        <UserRoundPen size={17} />
        H5
      </button>
      <button className={view === 'card' ? 'active' : ''} type="button" onClick={() => onSwitch('card')}>
        <ScrollText size={17} />
        结局卡
      </button>
    </nav>
  );
}

function Sheet({ back, flipped, front, index, total }: {
  back: Face;
  flipped: boolean;
  front: Face;
  index: number;
  total: number;
}) {
  const depth = flipped ? total - index : index;
  const zIndex = flipped ? index + 1 : total - index;
  return (
    <div
      className={`sheet ${flipped ? 'flipped' : ''}`}
      style={{ zIndex, '--sheet-depth': `${depth * -0.55}px` } as React.CSSProperties}
    >
      <div className="leaf front">
        <FaceContent face={front} />
      </div>
      <div className="leaf back">
        <FaceContent face={back} />
      </div>
    </div>
  );
}

function FaceContent({ face }: { face: Face }) {
  if (face.type === 'blank') {
    return <div className="leaf-inner" />;
  }
  if (face.type === 'plate') {
    return (
      <div className="leaf-inner plate">
        <div className="plate-title">{face.title}</div>
        <div className="era-orn" />
        <div className="plate-sub">{face.sub}</div>
        <p className="plate-epigraph">{face.epigraph}</p>
      </div>
    );
  }
  if (face.type === 'legend') {
    return (
      <div className="leaf-inner era-cover">
        <div className="era-year">当前传说</div>
        <div className="era-name">{face.legend}</div>
        <div className="era-orn" />
        <div className="era-count">{face.clueCount}/{face.nextTwistAt} 至下次转折 · {face.nextRevealAt} 至真相</div>
      </div>
    );
  }
  if (face.type === 'template') {
    return (
      <div className="leaf-inner entry-page">
        <div className="entry-date">随机角色卡</div>
        <h3 className="entry-title">{face.character.name}</h3>
        <div className="entry-rule" />
        <div className="entry-text">
          {face.character.profile}
          <br />
          <br />
          标签: {face.character.tags.join(' / ')}
        </div>
        <div className="entry-foot">
          <span className="mood-seal">卡</span>
          <span className="folio">EchoLog Template</span>
        </div>
      </div>
    );
  }
  if (face.type === 'cast') {
    return (
      <div className="leaf-inner cast-page">
        <div className="entry-date">角色墙</div>
        <h3 className="entry-title">仍在场的人</h3>
        <div className="cast-list">
          {face.characters.map((character) => (
            <article key={character.charId}>
              <strong>{character.name}</strong>
              <span>{character.tags.slice(0, 3).join(' / ')}</span>
            </article>
          ))}
        </div>
      </div>
    );
  }
  if (face.type === 'ending') {
    return (
      <div className="leaf-inner plate">
        <div className="plate-title">{face.title}</div>
        <div className="era-orn" />
        <p className="plate-epigraph">{face.text}</p>
      </div>
    );
  }
  return (
    <div className={`leaf-inner entry-page ${face.act.type}`}>
      <div className="entry-date">{face.act.type.toUpperCase()} · #{face.act.seq}</div>
      <h3 className="entry-title">{face.act.chronicle}</h3>
      <div className="entry-rule" />
      <div className="entry-text">{face.act.narrative}</div>
      <div className="entry-foot">
        <span className="mood-seal">{sealFor(face.act.type)}</span>
        <span className="folio">第 {face.folio} 页 · {face.names}</span>
      </div>
    </div>
  );
}

function BookControls({ activeIndex, faces, flipped, onFlip, sheetCount }: {
  activeIndex: number;
  faces: Face[];
  flipped: number;
  onFlip: (target: number) => void;
  sheetCount: number;
}) {
  const nodes = timelineNodes(faces);
  return (
    <>
      <div className="controls">
        <button className="nav-btn" disabled={flipped === 0} type="button" onClick={() => onFlip(flipped - 1)}>
          <ChevronLeft size={16} />
          前页
        </button>
        <div className="timeline" role="tablist" aria-label="EchoLog sections">
          {nodes.map((node, index) => (
            <button
              className={`tl-node ${index === activeIndex ? 'active' : ''}`}
              key={node.label}
              type="button"
              onClick={() => onFlip(Math.floor(node.faceIndex / 2) + (node.faceIndex % 2))}
            >
              {node.label}
            </button>
          ))}
        </div>
        <button className="nav-btn" disabled={flipped === sheetCount} type="button" onClick={() => onFlip(flipped + 1)}>
          后页
          <ChevronRight size={16} />
        </button>
      </div>
      <footer className="stage-foot">
        <span>← → 翻页 · 拖动或滚轮亦可 · 移动鼠标可环视</span>
      </footer>
    </>
  );
}

function PhoneJoin({
  email,
  error,
  featureAct,
  nameEdit,
  phase,
  selectedTag,
  story,
  onEmailChange,
  onNameChange,
  onOpenBook,
  onSubmit,
  onTagChange,
}: {
  email: string;
  error: string;
  featureAct: Act | null;
  nameEdit: string;
  phase: PhonePhase;
  selectedTag: string;
  story: MockStoryState;
  onEmailChange: (value: string) => void;
  onNameChange: (value: string) => void;
  onOpenBook: () => void;
  onSubmit: () => void;
  onTagChange: (value: string) => void;
}) {
  return (
    <section className="phone-stage">
      <AnimatePresence mode="wait">
        {phase === 'draw' && (
          <motion.div className="phone-scroll" key="draw" {...pageMotion}>
            <p className="entry-date">EchoLog Draw</p>
            <h1>{nameEdit || story.template.name}</h1>
            <p>{story.template.profile}</p>
            <div className="tag-row">
              {(selectedTag ? [selectedTag, ...story.template.tags.filter((tag) => tag !== selectedTag).slice(0, 2)] : story.template.tags).map((tag) => (
                <span key={tag}>{tag}</span>
              ))}
            </div>
            <label>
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
            <label>
              邮箱
              <input value={email} onChange={(event) => onEmailChange(event.target.value)} placeholder="可选" />
            </label>
            {error && <p className="form-error">{error}</p>}
            <button className="open-book inline" type="button" onClick={onSubmit}>
              <span className="open-book-seal">入</span>
              <span className="open-book-text">进入 EchoLog</span>
            </button>
          </motion.div>
        )}
        {phase === 'writing' && (
          <motion.div className="phone-scroll waiting" key="writing" {...pageMotion}>
            <Sparkles size={42} />
            <h1>EchoLog 正在把你写进去...</h1>
          </motion.div>
        )}
        {phase === 'reveal' && (
          <motion.div className="phone-scroll reveal" key="reveal" {...pageMotion}>
            <p className="entry-date">First Echo</p>
            <h1>你已入页</h1>
            <p>{featureAct?.narrative ?? '第一幕正在显影。'}</p>
            <button className="nav-btn strong" type="button" onClick={onOpenBook}>打开卷册</button>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}

function EndingCard({ character }: { character: Character | null }) {
  return (
    <section className="ending-scene">
      <article className="ending-card">
        <span className="stage-seal">E</span>
        <p className="entry-date">EchoLog Ending</p>
        <h1>{character?.name ?? '煎饼侠·王'}</h1>
        <p>你把最后一张线索票塞进钟楼门缝。后来的人说,每当谜题跑偏,门缝里都会飘出一股刚出锅的葱香。</p>
        <div className="qr-mark">EchoLog</div>
      </article>
    </section>
  );
}

function buildFaces(story: MockStoryState): Face[] {
  const characterName = (charId: string) => story.characters.find((character) => character.charId === charId)?.name ?? charId;
  const faces: Face[] = [
    {
      type: 'plate',
      title: brandTitle,
      sub: brandSub,
      epigraph: '开放世界不会结算。\n它只把每一次撞见,\n折成下一页回声。',
    },
    {
      type: 'legend',
      legend: story.world.legend,
      clueCount: story.world.clueCount,
      nextTwistAt: story.world.nextTwistAt,
      nextRevealAt: story.world.nextRevealAt,
    },
    { type: 'template', character: story.template },
  ];

  story.acts.slice(-10).forEach((act, index) => {
    faces.push({
      type: 'entry',
      act,
      folio: index + 1,
      names: act.involved.map(characterName).join('、') || 'EchoLog',
    });
  });
  faces.push({ type: 'cast', characters: story.characters });
  faces.push({
    type: 'ending',
    title: '未完',
    text: '掩卷之后,请回到下一次回声里。',
  });
  if (faces.length % 2 !== 0) {
    faces.push({ type: 'blank' });
  }
  return faces;
}

function timelineNodes(faces: Face[]): Array<{ label: string; faceIndex: number }> {
  const nodes = [
    { label: '封面', faceIndex: 0 },
    { label: '传说', faceIndex: 1 },
    { label: '抽卡', faceIndex: 2 },
  ];
  const firstEntry = faces.findIndex((face) => face.type === 'entry');
  const cast = faces.findIndex((face) => face.type === 'cast');
  if (firstEntry >= 0) {
    nodes.push({ label: '事件流', faceIndex: firstEntry });
  }
  if (cast >= 0) {
    nodes.push({ label: '角色', faceIndex: cast });
  }
  return nodes;
}

function activeTimelineIndex(faces: Face[], currentFace: number): number {
  let active = 0;
  timelineNodes(faces).forEach((node, index) => {
    if (node.faceIndex <= currentFace) {
      active = index;
    }
  });
  return active;
}

function setupDust(canvas: HTMLCanvasElement | null): void {
  if (!canvas || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    return;
  }
  const context = canvas.getContext('2d');
  if (!context) {
    return;
  }
  let particles: Array<{ x: number; y: number; r: number; vx: number; vy: number; a: number; tw: number }> = [];
  let width = 0;
  let height = 0;
  const resize = () => {
    width = canvas.width = window.innerWidth * window.devicePixelRatio;
    height = canvas.height = window.innerHeight * window.devicePixelRatio;
    const count = Math.min(90, Math.floor((window.innerWidth * window.innerHeight) / 16000));
    particles = Array.from({ length: count }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: (Math.random() * 1.6 + 0.4) * window.devicePixelRatio,
      vx: (Math.random() - 0.5) * 0.12 * window.devicePixelRatio,
      vy: (-Math.random() * 0.18 - 0.03) * window.devicePixelRatio,
      a: Math.random() * 0.5 + 0.1,
      tw: Math.random() * Math.PI * 2,
    }));
  };
  const tick = () => {
    context.clearRect(0, 0, width, height);
    for (const particle of particles) {
      particle.x += particle.vx;
      particle.y += particle.vy;
      particle.tw += 0.015;
      if (particle.y < -10 || particle.x < -10 || particle.x > width + 10) {
        particle.x = Math.random() * width;
        particle.y = height + 10;
      }
      const alpha = particle.a * (0.6 + 0.4 * Math.sin(particle.tw));
      context.beginPath();
      context.arc(particle.x, particle.y, particle.r, 0, Math.PI * 2);
      context.fillStyle = `rgba(214, 190, 140, ${alpha.toFixed(3)})`;
      context.fill();
    }
    window.requestAnimationFrame(tick);
  };
  resize();
  window.addEventListener('resize', resize);
  tick();
}

function sealFor(type: Act['type']): string {
  return {
    act: '记',
    beat: '节',
    twist: '转',
    reveal: '真',
  }[type];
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
    characters: story.characters.map((character) => ({ ...character, tags: [...character.tags] })),
  };
}

const pageMotion = {
  initial: { opacity: 0, y: 20 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -14 },
  transition: { duration: 0.42, ease: [0.16, 1, 0.3, 1] },
} as const;
