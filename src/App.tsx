import { useEffect, useMemo, useRef, useState } from 'react';
import { Lightbulb, MonitorUp, ReceiptText } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  type ApiAdminState,
  type ApiPrintJob,
  type ApiPrintKind,
  apiIdeaToTrackedIdea,
  apiWorldToStoryState,
  fetchAdmin,
  fetchAdminPrintJobs,
  fetchIdea,
  fetchWorld,
  requestIdeaPrint,
  resetAdminStory,
  setHostPhase,
  submitIdea as submitIdeaApi,
  trackingUrlForIdea,
  updateAdmin,
} from './api/hackathon';
import {
  type IdeaStatusView,
  type MockStoryState,
  type SubmitIdeaResult,
  submitIdeaMockWorld,
} from './mock/story';
import { type AsciiBookPage, getAsciiBookPages, getEditionDigest, getTrackedIdea } from './view-model/storyEntries';

type ViewMode = 'phone' | 'screen' | 'card' | 'admin';
type PhonePhase = 'submit' | 'accepted' | 'tracking';
type PublicViewMode = Exclude<ViewMode, 'admin'>;

const brandTitle = 'EchoLog';
const brandSub = 'AI Hackathon Relay';

export interface BookPage extends AsciiBookPage {}

export function App() {
  const [view, setView] = useState<ViewMode>(() => initialViewMode());
  const [world, setWorld] = useState<MockStoryState>(() => createInitialLiveWorld());
  const [phase, setPhase] = useState<PhonePhase>('submit');
  const [ideaText, setIdeaText] = useState('');
  const [investorName, setInvestorName] = useState('');
  const [email, setEmail] = useState('');
  const [submitResult, setSubmitResult] = useState<Extract<SubmitIdeaResult, { accepted: true }> | null>(null);
  const [submitError, setSubmitError] = useState('');
  const [trackedIdeaFromApi, setTrackedIdeaFromApi] = useState<IdeaStatusView | null>(null);

  const trackedIdea = useMemo(
    () => trackedIdeaFromApi ?? getTrackedIdea(world, submitResult?.ideaId ?? null),
    [submitResult?.ideaId, trackedIdeaFromApi, world],
  );

  useEffect(() => {
    const interval = window.setInterval(() => {
      if (document.hidden) {
        return;
      }
      refreshWorld();
    }, 6000);
    refreshWorld();
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    if (!submitResult) {
      return;
    }
    let cancelled = false;
    async function refreshTrackedIdea() {
      try {
        const apiIdea = await fetchIdea(submitResult!.ideaId);
        if (!cancelled) {
          setTrackedIdeaFromApi(apiIdeaToTrackedIdea(apiIdea, submitResult!.text));
        }
      } catch {
        setTrackedIdeaFromApi(null);
      }
    }
    const interval = window.setInterval(refreshTrackedIdea, 3000);
    refreshTrackedIdea();
    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [submitResult]);

  useEffect(() => {
    if (phase === 'accepted' && trackedIdea?.teamName) {
      setPhase('tracking');
    }
  }, [phase, trackedIdea?.teamName]);

  function switchView(nextView: ViewMode) {
    setView(nextView);
    if (nextView === 'screen') {
      window.location.hash = '#/screen';
      window.localStorage.setItem('echolog_view', 'screen');
      return;
    }
    if (nextView !== 'admin') {
      window.localStorage.setItem('echolog_view', nextView);
    }
    window.history.replaceState(null, '', window.location.pathname + window.location.search);
  }

  async function refreshWorld() {
    try {
      const apiWorld = await fetchWorld(0);
      setWorld((previous) => apiWorldToStoryState(apiWorld, previous));
    } catch {
      setWorld(nextWorldAfterApiFailure);
    }
  }

  async function submitIdea() {
    setSubmitError('');
    try {
      const result = await submitIdeaApi({ text: ideaText, investorName, email });
      if (!result.accepted) {
        setSubmitError(result.error.message);
        setPhase('submit');
        return;
      }
      setSubmitResult(result);
      setPhase('accepted');
      await refreshWorld();
      const apiIdea = await fetchIdea(result.ideaId);
      setTrackedIdeaFromApi(apiIdeaToTrackedIdea(apiIdea, result.text));
    } catch {
      setWorld((previous) => {
        const next = cloneWorld(previous);
        const result = submitIdeaMockWorld(next, { text: ideaText, investorName, email });
        if (!result.accepted) {
          setSubmitError(result.error.message);
          setPhase('submit');
          return next;
        }
        setSubmitResult(result);
        setTrackedIdeaFromApi(null);
        setPhase('accepted');
        return next;
      });
    }
  }

  return (
    <main className="echolog-shell">
      <ModeSwitch view={view} onSwitch={switchView} />
      {view === 'phone' && (
        <PhoneFlow
          email={email}
          error={submitError}
          ideaText={ideaText}
          investorName={investorName}
          phase={phase}
          result={submitResult}
          trackedIdea={trackedIdea}
          world={world}
          onEmailChange={setEmail}
          onIdeaTextChange={setIdeaText}
          onInvestorNameChange={setInvestorName}
          onScreen={() => switchView('screen')}
          onSubmit={submitIdea}
          onTracking={() => setPhase('tracking')}
        />
      )}
      {view === 'screen' && <HackathonScreen world={world} />}
      {view === 'card' && <CertificateCard trackedIdea={trackedIdea} world={world} />}
      {view === 'admin' && <AdminPanel />}
    </main>
  );
}

function initialViewMode(): ViewMode {
  return routeViewMode(window.location.pathname, window.location.hash, window.localStorage.getItem('echolog_view'));
}

export function routeViewMode(pathname: string, hash: string, stored: string | null): ViewMode {
  if (pathname === '/admin' || hash === '#/admin') {
    return 'admin';
  }
  if (hash === '#/screen') {
    return 'screen';
  }
  return stored === 'screen' || stored === 'card' ? stored : 'phone';
}

export function publicViewModes(): PublicViewMode[] {
  return ['phone', 'screen', 'card'];
}

function ModeSwitch({ onSwitch, view }: { onSwitch: (view: ViewMode) => void; view: ViewMode }) {
  return (
    <nav className="mode-switch" aria-label="展示模式">
      {publicViewModes().map((mode) => (
        <button className={view === mode ? 'active' : ''} type="button" onClick={() => onSwitch(mode)} key={mode}>
          {mode === 'phone' && <Lightbulb size={17} />}
          {mode === 'screen' && <MonitorUp size={17} />}
          {mode === 'card' && <ReceiptText size={17} />}
          {modeLabel(mode)}
        </button>
      ))}
    </nav>
  );
}

function modeLabel(mode: PublicViewMode): string {
  if (mode === 'phone') return '投idea';
  if (mode === 'screen') return '大屏';
  return '证书';
}

function PhoneFlow({
  email,
  error,
  ideaText,
  investorName,
  phase,
  result,
  trackedIdea,
  world,
  onEmailChange,
  onIdeaTextChange,
  onInvestorNameChange,
  onScreen,
  onSubmit,
  onTracking,
}: {
  email: string;
  error: string;
  ideaText: string;
  investorName: string;
  phase: PhonePhase;
  result: Extract<SubmitIdeaResult, { accepted: true }> | null;
  trackedIdea: IdeaStatusView | null;
  world: MockStoryState;
  onEmailChange: (value: string) => void;
  onIdeaTextChange: (value: string) => void;
  onInvestorNameChange: (value: string) => void;
  onScreen: () => void;
  onSubmit: () => void;
  onTracking: () => void;
}) {
  const digest = getEditionDigest(world);
  return (
    <section className="phone-stage">
      <AnimatePresence mode="wait">
        {phase === 'submit' && (
          <motion.div className="phone-scroll idea-card" key="submit" {...pageMotion}>
            <div className="phone-kicker">{brandTitle} · {digest.label}</div>
            <h1>投一个 idea 给 AI 队伍</h1>
            <p>它们会认领、开发、跑偏、路演,你在追踪页看它被做成什么样。</p>
            <label>
              idea
              <textarea
                maxLength={30}
                value={ideaText}
                onChange={(event) => onIdeaTextChange(event.target.value)}
                placeholder="例: 给评委的咖啡自动写点评"
              />
              <span className="field-count">{ideaText.length} / 30</span>
            </label>
            <label>
              投资人署名
              <input maxLength={12} value={investorName} onChange={(event) => onInvestorNameChange(event.target.value)} placeholder="可选" />
            </label>
            <label>
              邮箱
              <input value={email} onChange={(event) => onEmailChange(event.target.value)} placeholder="可选,用于结果通知" />
            </label>
            <EditionTicker world={world} />
            {error && <p className="form-error">{error}</p>}
            <button className="open-book inline" type="button" onClick={onSubmit}>
              <span className="open-book-seal">E</span>
              <span className="open-book-text">提交给组委会</span>
            </button>
            <button className="screen-hint" type="button" onClick={onScreen}>
              打开展位大屏
            </button>
          </motion.div>
        )}
        {phase === 'accepted' && (
          <motion.div className="phone-scroll receipt-card" key="accepted" {...pageMotion}>
            <div className="phone-kicker">组委会已受理</div>
            <h1>{result?.receiptNo ?? 'HK7-000'}</h1>
            <p>你的 idea 已进入第 {world.edition.no} 届评审池。下一次 tick 内,AI 队伍会先开始议论它。</p>
            <div className="receipt-box">
              <span>idea</span>
              <strong>{result?.text}</strong>
            </div>
            {result && (
              <a className="track-link" href={trackingUrlForIdea(result.ideaId)} target="_blank" rel="noreferrer">
                打开项目追踪页 /idea/{result.ideaId.replace(/\D+/g, '')}
              </a>
            )}
            <button className="nav-btn strong" type="button" onClick={onTracking}>
              追踪它的命运
            </button>
          </motion.div>
        )}
        {phase === 'tracking' && (
          <motion.div className="phone-scroll tracking-card" key="tracking" {...pageMotion}>
            <div className="phone-kicker">{trackedIdea?.receiptNo ?? result?.receiptNo}</div>
            <h1>{trackedIdea?.teamName ?? '等待认领'}</h1>
            <p>{trackedIdea?.currentForm ?? 'idea 正在池子里等待一支队伍伸手。'}</p>
            {trackedIdea && <IdeaTimeline status={trackedIdea} />}
            <div className="bug-card">
              <span>最新 bug</span>
              <strong>{trackedIdea?.currentBug ?? '等待第一条现场反馈'}</strong>
            </div>
            {(trackedIdea ?? result) && (
              <a className="track-link" href={trackingUrlForIdea((trackedIdea ?? result)!.ideaId)} target="_blank" rel="noreferrer">
                后端项目追踪页
              </a>
            )}
            <button className="nav-btn strong" type="button" onClick={onScreen}>
              看大屏翻页
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}

function EditionTicker({ world }: { world: MockStoryState }) {
  const digest = getEditionDigest(world);
  return (
    <div className="edition-ticker">
      <span>{digest.label} · {digest.phaseLabel}</span>
      <strong>{digest.activeProjectCount} 支队伍正在开发 / {digest.ideaCount} 个 idea 入池</strong>
    </div>
  );
}

function IdeaTimeline({ status }: { status: IdeaStatusView }) {
  return (
    <ol className="idea-timeline">
      {status.timeline.map((item) => (
        <li className={item.reached ? 'reached' : ''} key={item.key}>
          <span aria-hidden="true" />
          <div>
            <strong>{item.label}</strong>
            <p>{item.detail}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

function HackathonScreen({ world }: { world: MockStoryState }) {
  const [flipped, setFlipped] = useState(0);
  const bookRef = useRef<HTMLDivElement | null>(null);
  const digest = getEditionDigest(world);
  const pages = useMemo(() => buildBookPages(world), [world]);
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
    <section className="hackathon-screen">
      <header className="screen-head">
        <div>
          <p>{brandSub}</p>
          <h1>{digest.label} · {digest.phaseLabel}</h1>
        </div>
        <EditionTicker world={world} />
      </header>
      <div className="screen-book-layout">
        <section className="screen-book-scene" aria-label="EchoLog ASCII 书籍大屏">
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
        <aside className="event-ledger">
          <div className="ledger-title">LIVE BUS</div>
          {world.ideas.length > 0 && (
            <div className="screen-track-list" aria-label="项目追踪链接">
              {world.ideas.slice(-4).reverse().map((idea) => (
                <a href={trackingUrlForIdea(idea.ideaId)} key={idea.ideaId} target="_blank" rel="noreferrer">
                  {idea.receiptNo} · 追踪项目
                </a>
              ))}
            </div>
          )}
          {world.events.slice(-6).reverse().map((event) => (
            <p key={event.eventId}>{event.location} :: {event.text}</p>
          ))}
        </aside>
      </div>
      <footer className="screen-foot">
        <span>ASCII UI 书页持续写入 · 满页自动翻页 · 当前面 {currentFace + 1} / {Math.max(pages.length, 1)}</span>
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
        <motion.pre className="book-writing ascii-writing" key={page.pageId} initial="hidden" animate="show">
          {page.lines.map((line, index) => (
            <motion.span
              custom={index}
              key={`${line}-${index}`}
              variants={{
                hidden: { opacity: 0, clipPath: 'inset(0 100% 0 0)' },
                show: (lineIndex: number) => ({
                  opacity: 1,
                  clipPath: 'inset(0 0% 0 0)',
                  transition: { delay: lineIndex * 0.14, duration: 0.42, ease: [0.16, 1, 0.3, 1] },
                }),
              }}
            >
              {line}
            </motion.span>
          ))}
        </motion.pre>
      ) : (
        <div className="book-writing empty" />
      )}
    </article>
  );
}

function CertificateCard({ trackedIdea, world }: { trackedIdea: IdeaStatusView | null; world: MockStoryState }) {
  return (
    <section className="ending-scene">
      <article className="ending-card">
        <span className="stage-seal">E</span>
        <p className="phone-kicker">EchoLog Certificate</p>
        <h1>{trackedIdea?.receiptNo ?? `HK${world.edition.no}-PENDING`}</h1>
        <p>{trackedIdea ? `你的 idea「${trackedIdea.text}」正在被 ${trackedIdea.teamName ?? 'AI 队伍'} 处理。` : '先提交一个 idea,这里会生成参赛证书预览。'}</p>
        <div className="bug-card">
          <span>当前形态</span>
          <strong>{trackedIdea?.currentForm ?? '等待受理'}</strong>
        </div>
        {trackedIdea && (
          <a className="track-link" href={trackingUrlForIdea(trackedIdea.ideaId)} target="_blank" rel="noreferrer">
            打开 /idea/{trackedIdea.ideaId.replace(/\D+/g, '')} 追踪页
          </a>
        )}
        <div className="qr-mark"><ReceiptText size={26} /> EchoLog</div>
      </article>
    </section>
  );
}

function AdminPanel() {
  const [admin, setAdmin] = useState<ApiAdminState | null>(null);
  const [storyBackground, setStoryBackground] = useState('');
  const [beatIntervalSeconds, setBeatIntervalSeconds] = useState(25);
  const [generationPaused, setGenerationPaused] = useState(false);
  const [status, setStatus] = useState('正在读取后台设置...');
  const [busy, setBusy] = useState(false);
  const [printJobs, setPrintJobs] = useState<ApiPrintJob[]>([]);
  const [printIdeaId, setPrintIdeaId] = useState('');
  const [printKind, setPrintKind] = useState<ApiPrintKind>('receipt');
  const [printBusy, setPrintBusy] = useState(false);

  useEffect(() => {
    void reload();
    void reloadPrintJobs();
    const interval = window.setInterval(() => {
      if (!document.hidden) {
        void reloadPrintJobs();
      }
    }, 3000);
    return () => window.clearInterval(interval);
  }, []);

  async function reload() {
    setBusy(true);
    try {
      const next = await fetchAdmin();
      setAdmin(next);
      setStoryBackground(next.storyBackground);
      setBeatIntervalSeconds(next.beatIntervalSeconds);
      setGenerationPaused(next.generationPaused);
      setStatus('后台设置已同步');
    } catch (error) {
      setStatus(error instanceof Error ? error.message : '后台设置读取失败');
    } finally {
      setBusy(false);
    }
  }

  async function reloadPrintJobs() {
    try {
      const next = await fetchAdminPrintJobs();
      setPrintJobs(next.jobs);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : '打印状态读取失败');
    }
  }

  async function sendPrint() {
    setPrintBusy(true);
    try {
      const next = await requestIdeaPrint({ ideaId: printIdeaId, kind: printKind });
      setPrintJobs(next.jobs);
      setStatus(`已发送 ${printKind} 打印任务`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : '发送打印失败');
    } finally {
      setPrintBusy(false);
    }
  }

  async function save() {
    setBusy(true);
    try {
      const next = await updateAdmin({ storyBackground, beatIntervalSeconds, generationPaused });
      setAdmin(next);
      setStatus('已保存管理设置');
    } catch (error) {
      setStatus(error instanceof Error ? error.message : '保存失败');
    } finally {
      setBusy(false);
    }
  }

  async function host(action: 'skip_phase' | 'finale', phase?: 'pitch' | 'awards') {
    setBusy(true);
    try {
      await setHostPhase(action, phase);
      setStatus(phase ? `已跳转到 ${phase}` : '已进入终局');
    } catch (error) {
      setStatus(error instanceof Error ? error.message : '主持控制失败');
    } finally {
      setBusy(false);
    }
  }

  async function reset() {
    if (!window.confirm('确认重置现场世界? 会清空 idea、项目和队列。')) {
      return;
    }
    setBusy(true);
    try {
      const next = await resetAdminStory();
      setAdmin(next);
      setStoryBackground(next.storyBackground);
      setBeatIntervalSeconds(next.beatIntervalSeconds);
      setGenerationPaused(next.generationPaused);
      setStatus('现场世界已重置');
    } catch (error) {
      setStatus(error instanceof Error ? error.message : '重置失败');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="admin-stage">
      <article className="admin-panel">
        <p className="phone-kicker">EchoLog Admin</p>
        <h1>现场管理员面板</h1>
        <p>连接后端 /api/admin 和 /api/host,用于 hackathon 现场控节奏。</p>
        <div className="admin-grid">
          <label>
            世界背景
            <textarea value={storyBackground} onChange={(event) => setStoryBackground(event.target.value)} />
          </label>
          <label>
            tick 间隔秒数
            <input
              min={1}
              max={3600}
              type="number"
              value={beatIntervalSeconds}
              onChange={(event) => setBeatIntervalSeconds(Number(event.target.value))}
            />
          </label>
          <label className="admin-toggle">
            <input checked={generationPaused} type="checkbox" onChange={(event) => setGenerationPaused(event.target.checked)} />
            暂停项目生成
          </label>
        </div>
        <div className="admin-actions">
          <button className="nav-btn strong" disabled={busy} type="button" onClick={save}>保存设置</button>
          <button className="nav-btn" disabled={busy} type="button" onClick={reload}>刷新</button>
          <button className="nav-btn" disabled={busy} type="button" onClick={() => host('skip_phase', 'pitch')}>跳到路演</button>
          <button className="nav-btn" disabled={busy} type="button" onClick={() => host('skip_phase', 'awards')}>跳到颁奖</button>
          <button className="nav-btn danger" disabled={busy} type="button" onClick={reset}>重置现场</button>
        </div>
        <section className="print-admin">
          <div>
            <p className="phone-kicker">Print Queue</p>
            <h2>打印发送管理</h2>
          </div>
          <div className="print-send-row">
            <label>
              idea id
              <input value={printIdeaId} onChange={(event) => setPrintIdeaId(event.target.value)} placeholder="例如 7 或 idea_7" />
            </label>
            <label>
              类型
              <select value={printKind} onChange={(event) => setPrintKind(event.target.value as ApiPrintKind)}>
                <option value="receipt">受理票</option>
                <option value="certificate">证书</option>
              </select>
            </label>
            <button className="nav-btn strong" disabled={printBusy || !printIdeaId.trim()} type="button" onClick={sendPrint}>
              手动发送打印
            </button>
            <button className="nav-btn" disabled={printBusy} type="button" onClick={reloadPrintJobs}>
              刷新打印状态
            </button>
          </div>
          <PrintJobList jobs={printJobs} />
        </section>
        <div className="admin-stats">
          <span>{status}</span>
          <strong>{admin ? `${admin.stats.ideas} ideas / ${admin.stats.agents} agents / ${admin.stats.events} events / ${admin.stats.pendingPrintJobs} pending prints` : '等待后台数据'}</strong>
        </div>
      </article>
    </section>
  );
}

function PrintJobList({ jobs }: { jobs: ApiPrintJob[] }) {
  if (jobs.length === 0) {
    return <p className="print-empty">暂无打印任务。提交 idea 后会自动生成受理票,也可以手动补发。</p>;
  }
  return (
    <div className="print-job-list">
      {jobs.map((job) => (
        <article className={`print-job ${job.status}`} key={job.ticketId}>
          <div>
            <strong>#{job.ticketId} · {printKindLabel(job.kind)}</strong>
            <p>{job.receiptNo ?? '无编号'} · {job.idea ?? '榜单/现场票据'}</p>
          </div>
          <span>{printStatusLabel(job.status)}</span>
        </article>
      ))}
    </div>
  );
}

function printKindLabel(kind: ApiPrintJob['kind']): string {
  if (kind === 'receipt') return '受理票';
  if (kind === 'certificate') return '证书';
  return '榜单';
}

function printStatusLabel(status: ApiPrintJob['status']): string {
  if (status === 'printed') return '已成功';
  if (status === 'dropped') return '已丢弃';
  return '等待打印';
}

function cloneWorld(world: MockStoryState): MockStoryState {
  return {
    ...world,
    edition: { ...world.edition },
    agents: world.agents.map((agent) => ({ ...agent })),
    teams: world.teams.map((team) => ({ ...team, memberIds: [...team.memberIds] })),
    ideas: world.ideas.map((idea) => ({ ...idea })),
    events: world.events.map((event) => ({ ...event })),
  };
}

export function buildBookPages(world: MockStoryState, _maxChars = 112): BookPage[] {
  return getAsciiBookPages(world);
}

export function createInitialLiveWorld(): MockStoryState {
  return {
    edition: {
      no: 1,
      phase: 'opening',
      durationMinutes: 15,
      phaseEndsInSeconds: 0,
    },
    agents: [],
    teams: [],
    ideas: [],
    events: [],
    nextIdeaId: 1,
    nextEventId: 1,
    nowTick: 0,
  };
}

export function nextWorldAfterApiFailure(previous: MockStoryState): MockStoryState {
  return previous;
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

const pageMotion = {
  initial: { opacity: 0, y: 20 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -14 },
  transition: { duration: 0.42, ease: [0.16, 1, 0.3, 1] },
} as const;
