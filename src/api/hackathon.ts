import type {
  Agent,
  HackathonPhase,
  Idea,
  IdeaStatus,
  IdeaStatusView,
  MockStoryState,
  SubmitIdeaResult,
  Team,
  WorldEvent,
} from '../mock/story';

export interface ApiEdition {
  no: number;
  phase: HackathonPhase;
  phaseEndsAt: number;
}

export interface ApiAgent {
  id: string;
  name: string;
  location: Agent['location'];
  teamId: string | null;
  talking: boolean;
}

export interface ApiConversation {
  id: number;
  location: Agent['location'];
  lines: Array<{ speakerId: string; text: string }>;
}

export interface ApiArtifactSummary {
  artifactId: number;
  type: 'html';
  title: string;
  summary: string;
  version: number;
  url: string;
  apiUrl: string;
}

export interface ApiProject {
  projectId: number;
  ideaId: number;
  teamName: string;
  ideaText: string;
  currentForm: string;
  progress: number;
  currentBug: string;
  artifact: ApiArtifactSummary | null;
}

export interface ApiEvent {
  id: number;
  type: string;
  ideaId?: number;
  projectId?: number;
  teamName?: string;
  receiptNo?: string;
  idea?: string;
  text?: string;
  progress?: number;
  currentBug?: string;
  review?: string;
  rank?: number;
}

export interface ApiWorld {
  edition: ApiEdition;
  agents: ApiAgent[];
  conversations: ApiConversation[];
  projects: ApiProject[];
  events: ApiEvent[];
}

export interface ApiIdea {
  ideaId: number;
  receiptNo: string;
  status: IdeaStatus;
  teamName: string | null;
  projectId: number | null;
  currentForm: string;
  progress: number;
  currentBug: string | null;
  artifact: ApiArtifactSummary | null;
  gossip: string[];
  review: string | null;
  rank: number | null;
}

export interface ApiAdminStats {
  ideas: number;
  agents: number;
  events: number;
  pendingPrintJobs: number;
}

export interface ApiAdminState {
  storyBackground: string;
  beatIntervalSeconds: number;
  generationPaused: boolean;
  stats: ApiAdminStats;
  reset?: boolean;
}

export type ApiPrintKind = 'receipt' | 'certificate';
export type ApiPrintStatus = 'pending' | 'printed' | 'dropped';

export interface ApiPrintJob {
  ticketId: number;
  kind: ApiPrintKind | 'leaderboard';
  status: ApiPrintStatus;
  ideaId?: number;
  receiptNo?: string;
  idea?: string;
  investorName?: string | null;
}

export interface ApiPrintJobsResponse {
  jobs: ApiPrintJob[];
  job?: ApiPrintJob;
}

export type HostAction = 'start' | 'skip_phase' | 'finale';

export async function submitIdea(input: { text: string; investorName?: string; email?: string }): Promise<SubmitIdeaResult> {
  const response = await fetch('/api/idea', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  const payload = await response.json();
  if (!response.ok) {
    return {
      accepted: false,
      error: {
        code: payload?.error?.code ?? 'REJECTED',
        message: payload?.error?.message ?? '组委会认为这个点子过于超前,换一个吧',
      },
    };
  }
  return {
    accepted: true,
    ideaId: apiIdeaId(payload.ideaId),
    receiptNo: payload.receiptNo,
    text: input.text.trim(),
    investorName: input.investorName?.trim() || undefined,
  };
}

export async function fetchWorld(after = 0): Promise<ApiWorld> {
  return fetchJson<ApiWorld>(`/api/world?after=${after}`);
}

export async function fetchIdea(ideaId: string | number): Promise<ApiIdea> {
  return fetchJson<ApiIdea>(`/api/idea/${numericIdeaId(ideaId)}`);
}

export async function fetchAdmin(): Promise<ApiAdminState> {
  return fetchJson<ApiAdminState>('/api/admin');
}

export async function updateAdmin(input: Partial<Pick<ApiAdminState, 'beatIntervalSeconds' | 'generationPaused' | 'storyBackground'>>): Promise<ApiAdminState> {
  return fetchJson<ApiAdminState>('/api/admin', jsonRequest('POST', input));
}

export async function resetAdminStory(): Promise<ApiAdminState> {
  return fetchJson<ApiAdminState>('/api/admin/reset', jsonRequest('POST', { confirm: 'RESET' }));
}

export async function setHostPhase(action: HostAction, phase?: HackathonPhase): Promise<{ edition: ApiEdition }> {
  return fetchJson<{ edition: ApiEdition }>('/api/host', jsonRequest('POST', phase ? { action, phase } : { action }));
}

export async function fetchAdminPrintJobs(): Promise<ApiPrintJobsResponse> {
  return fetchJson<ApiPrintJobsResponse>('/api/admin/print');
}

export async function requestIdeaPrint(input: { ideaId: string | number; kind: ApiPrintKind }): Promise<ApiPrintJobsResponse> {
  return fetchJson<ApiPrintJobsResponse>('/api/admin/print', jsonRequest('POST', {
    ideaId: numericIdeaId(input.ideaId),
    kind: input.kind,
  }));
}

export function trackingUrlForIdea(ideaId: string | number): string {
  return `/idea/${numericIdeaId(ideaId)}`;
}

export function apiWorldToStoryState(api: ApiWorld, previous?: MockStoryState): MockStoryState {
  const apiTeamIds = unique(api.agents.map((agent) => agent.teamId).filter((teamId): teamId is string => Boolean(teamId)));
  const teamIdForProject = (project: ApiProject, index: number) => apiTeamIds[index] ?? apiTeamId(project.ideaId);
  const eventIdeas = new Map<number, { text?: string; receiptNo?: string }>();
  for (const event of api.events) {
    if (event.ideaId == null) {
      continue;
    }
    const current = eventIdeas.get(event.ideaId) ?? {};
    eventIdeas.set(event.ideaId, {
      text: typeof event.idea === 'string' ? event.idea : current.text,
      receiptNo: typeof event.receiptNo === 'string' ? event.receiptNo : current.receiptNo,
    });
  }

  const ideas: Idea[] = api.projects.map((project, index) => {
    const metadata = eventIdeas.get(project.ideaId);
    const rankEvent = [...api.events].reverse().find((event) => event.ideaId === project.ideaId && event.type === 'award');
    const reviewEvent = [...api.events].reverse().find((event) => event.ideaId === project.ideaId && (event.type === 'pitch' || event.type === 'award'));
    return {
      ideaId: apiIdeaId(project.ideaId),
      text: project.ideaText,
      receiptNo: metadata?.receiptNo ?? `E${String(api.edition.no).padStart(2, '0')}-I${String(project.ideaId).padStart(4, '0')}`,
      status: ideaStatusForProject(api.edition.phase, project.progress, rankEvent?.rank),
      teamId: teamIdForProject(project, index),
      currentForm: project.currentForm,
      progress: project.progress,
      currentBug: project.currentBug,
      review: typeof reviewEvent?.review === 'string' ? reviewEvent.review : undefined,
      rank: typeof rankEvent?.rank === 'number' ? rankEvent.rank : undefined,
      createdAt: 0,
    };
  });

  for (const [id, metadata] of eventIdeas) {
    if (!ideas.some((idea) => idea.ideaId === apiIdeaId(id))) {
      ideas.push({
        ideaId: apiIdeaId(id),
        text: metadata.text ?? '等待同步的 idea',
        receiptNo: metadata.receiptNo ?? `E${String(api.edition.no).padStart(2, '0')}-I${String(id).padStart(4, '0')}`,
        status: 'pooled',
        currentForm: metadata.text ?? '等待认领',
        progress: 0,
        currentBug: '等待第一条现场反馈',
        createdAt: 0,
      });
    }
  }

  const teams: Team[] = api.projects.map((project, index) => ({
    teamId: teamIdForProject(project, index),
    name: project.teamName,
    memberIds: api.agents.filter((agent) => agent.teamId === teamIdForProject(project, index) || agent.teamId === project.teamName).map((agent) => agent.id),
    ideaId: apiIdeaId(project.ideaId),
    currentForm: project.currentForm,
    progress: project.progress,
    currentBug: project.currentBug,
  }));

  const fallbackTeams = apiTeamIds;
  for (const teamId of fallbackTeams) {
    if (!teams.some((team) => team.teamId === teamId)) {
      teams.push({
        teamId,
        name: teamId,
        memberIds: api.agents.filter((agent) => agent.teamId === teamId).map((agent) => agent.id),
        currentForm: 'waiting in pool',
        progress: 0,
        currentBug: '等待 idea',
      });
    }
  }

  return {
    edition: {
      no: api.edition.no,
      phase: api.edition.phase,
      durationMinutes: 15,
      phaseEndsInSeconds: Math.max(0, api.edition.phaseEndsAt - Math.floor(Date.now() / 1000)),
    },
    agents: api.agents.map(apiAgentToAgent),
    teams,
    ideas,
    events: mergeEvents(previous?.events ?? [], api.events.map(apiEventToWorldEvent)),
    nextIdeaId: nextNumericId(ideas.map((idea) => idea.ideaId)) + 1,
    nextEventId: Math.max(0, ...api.events.map((event) => event.id), ...(previous?.events.map((event) => event.eventId) ?? [])) + 1,
    nowTick: previous?.nowTick ?? 0,
  };
}

export function apiIdeaToTrackedIdea(api: ApiIdea, ideaText?: string): IdeaStatusView {
  const idea = {
    ideaId: apiIdeaId(api.ideaId),
    receiptNo: api.receiptNo,
    text: ideaText ?? api.currentForm,
    status: api.status,
    teamId: api.projectId == null ? undefined : apiTeamId(api.projectId),
    currentForm: api.currentForm,
    progress: api.progress,
    currentBug: api.currentBug ?? '等待第一条现场反馈',
    review: api.review ?? undefined,
    rank: api.rank ?? undefined,
    createdAt: 0,
  };
  const events: WorldEvent[] = [
    { eventId: 1, type: 'accepted', ideaId: idea.ideaId, location: '评委席', text: `组委会受理新 idea:「${idea.text}」`, createdAt: 1 },
    ...api.gossip.map((text, index) => ({
      eventId: index + 2,
      type: 'gossip' as const,
      ideaId: idea.ideaId,
      teamId: idea.teamId,
      location: '泡面咖啡角' as const,
      text,
      createdAt: index + 2,
    })),
  ];
  if (api.teamName) {
    events.push({ eventId: events.length + 1, type: 'claimed', ideaId: idea.ideaId, teamId: idea.teamId, location: '工位区', text: `${api.teamName}认领了这个 idea`, createdAt: events.length + 1 });
  }
  if (api.progress > 0) {
    events.push({ eventId: events.length + 1, type: 'progress', ideaId: idea.ideaId, teamId: idea.teamId, location: '工位区', text: `${api.currentForm} 推进到 ${api.progress}%`, createdAt: events.length + 1 });
  }
  if (api.status === 'presented' || api.status === 'awarded') {
    events.push({ eventId: events.length + 1, type: 'pitch', ideaId: idea.ideaId, teamId: idea.teamId, location: '路演台', text: api.review ?? '已经登台路演', createdAt: events.length + 1 });
  }
  if (api.rank) {
    events.push({ eventId: events.length + 1, type: 'award', ideaId: idea.ideaId, teamId: idea.teamId, location: '评委席', text: `获得第 ${api.rank} 名`, createdAt: events.length + 1 });
  }
  return {
    ...idea,
    teamName: api.teamName ?? undefined,
    gossip: api.gossip,
    timeline: buildTrackedTimeline(idea, events),
  };
}

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init);
  const payload = await response.json();
  if (!response.ok) {
    throw new Error(payload?.error?.message ?? `Request failed: ${url}`);
  }
  return payload as T;
}

function jsonRequest(method: 'POST', body: unknown): RequestInit {
  return {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  };
}

function apiAgentToAgent(api: ApiAgent): Agent {
  const role = api.id.startsWith('j_') || api.name.includes('评委') ? 'judge' : 'hacker';
  return {
    agentId: api.id,
    name: api.name,
    role,
    persona: role === 'judge' ? 'AI评委' : 'AI参赛者',
    stack: role === 'judge' ? 'Review' : 'Hackathon',
    catchphrase: role === 'judge' ? '现场跑一下' : '先把 demo 跑起来',
    teamId: api.teamId ?? undefined,
    location: api.location,
    intent: api.talking ? '正在对话' : '等待下一次 tick',
  };
}

function apiEventToWorldEvent(event: ApiEvent): WorldEvent {
  return {
    eventId: event.id,
    type: eventType(event.type),
    ideaId: event.ideaId == null ? undefined : apiIdeaId(event.ideaId),
    teamId: event.projectId == null && event.ideaId == null ? undefined : apiTeamId(event.projectId ?? event.ideaId ?? 0),
    location: eventLocation(event.type),
    text: eventText(event),
    createdAt: event.id,
  };
}

function eventType(type: string): WorldEvent['type'] {
  if (type === 'idea_received') return 'accepted';
  if (type === 'idea_claimed') return 'claimed';
  if (type === 'project_update') return 'progress';
  if (type === 'award') return 'award';
  if (type === 'pitch') return 'pitch';
  if (type === 'gossip') return 'gossip';
  return 'bug';
}

function eventLocation(type: string): WorldEvent['location'] {
  if (type === 'pitch') return '路演台';
  if (type === 'award') return '评委席';
  if (type === 'gossip') return '泡面咖啡角';
  return '工位区';
}

function eventText(event: ApiEvent): string {
  if (event.text) return event.text;
  if (event.type === 'idea_received') return `组委会受理新 idea:「${event.idea ?? ''}」`;
  if (event.type === 'idea_claimed') return `${event.teamName ?? 'AI队伍'} 认领「${event.idea ?? ''}」`;
  if (event.type === 'project_update') return `项目推进到 ${event.progress ?? 0}%: ${event.currentBug ?? ''}`;
  if (event.type === 'pitch') return event.review ?? '项目登台路演';
  if (event.type === 'award') return `项目获得第 ${event.rank ?? '?'} 名`;
  return event.type;
}

function ideaStatusForProject(phase: HackathonPhase, progress: number, rank?: number): IdeaStatus {
  if (rank) return 'awarded';
  if (phase === 'awards') return 'awarded';
  if (phase === 'pitch') return 'presented';
  if (progress > 0) return 'developing';
  return 'claimed';
}

function mergeEvents(previous: WorldEvent[], next: WorldEvent[]): WorldEvent[] {
  const byId = new Map<number, WorldEvent>();
  for (const event of [...previous, ...next]) {
    byId.set(event.eventId, event);
  }
  return [...byId.values()].sort((a, b) => a.eventId - b.eventId);
}

function buildTrackedTimeline(
  idea: Pick<Idea, 'progress' | 'rank' | 'receiptNo' | 'status' | 'teamId'>,
  events: WorldEvent[],
): IdeaStatusView['timeline'] {
  const has = (type: WorldEvent['type']) => events.some((event) => event.type === type);
  return [
    { key: 'accepted', label: '受理', detail: `编号 ${idea.receiptNo}`, reached: true },
    { key: 'gossiped', label: '被议论', detail: has('gossip') ? '泡面咖啡角已经传开' : '等待第一次走廊八卦', reached: has('gossip') },
    { key: 'claimed', label: '被认领', detail: idea.teamId ? 'AI 队伍已把它拖进工位区' : '等待队伍下手', reached: Boolean(idea.teamId) },
    { key: 'developing', label: '开发中', detail: `进度 ${idea.progress}%`, reached: idea.progress > 0 },
    { key: 'pitch', label: '路演', detail: has('pitch') ? '已经登台' : '等待被讲成一个故事', reached: has('pitch') || idea.status === 'presented' || idea.status === 'awarded' },
    { key: 'rank', label: '名次', detail: idea.rank ? `第 ${idea.rank} 名` : '等待评委毒打', reached: Boolean(idea.rank) },
  ];
}

function apiIdeaId(value: string | number): string {
  return `idea_${numericIdeaId(value)}`;
}

function apiTeamId(value: string | number): string {
  return `team_${numericIdeaId(value)}`;
}

function numericIdeaId(value: string | number): number {
  if (typeof value === 'number') {
    return value;
  }
  const match = value.match(/\d+/);
  return match ? Number(match[0]) : 0;
}

function nextNumericId(ids: string[]): number {
  return Math.max(0, ...ids.map(numericIdeaId));
}

function unique<T>(values: T[]): T[] {
  return [...new Set(values)];
}
