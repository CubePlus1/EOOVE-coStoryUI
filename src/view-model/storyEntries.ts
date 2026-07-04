import type { IdeaStatusView, IdeaTimelineItem, MockStoryState } from '../mock/story';
import { getIdeaStatus } from '../mock/story';

export interface EditionDigest {
  label: string;
  phaseLabel: string;
  teamCount: number;
  ideaCount: number;
  activeProjectCount: number;
}

export interface AsciiBookPage {
  kind: 'ascii';
  pageId: string;
  lines: string[];
}

const phaseLabels: Record<MockStoryState['edition']['phase'], string> = {
  opening: '开幕组队',
  early_dev: '开发前期',
  mid_crisis: '中期危机',
  deadline: 'deadline 恐慌',
  pitch: '路演',
  awards: '颁奖',
};

export function getIdeaTimeline(world: MockStoryState, ideaId: string): IdeaTimelineItem[] {
  return getIdeaStatus(world, ideaId).timeline;
}

export function getTrackedIdea(world: MockStoryState, ideaId: string | null): IdeaStatusView | null {
  return ideaId ? getIdeaStatus(world, ideaId) : null;
}

export function getEditionDigest(world: MockStoryState): EditionDigest {
  return {
    label: `第${world.edition.no}届`,
    phaseLabel: phaseLabels[world.edition.phase],
    teamCount: world.teams.length,
    ideaCount: world.ideas.length,
    activeProjectCount: world.teams.filter((team) => Boolean(team.ideaId)).length,
  };
}

export function getAsciiBookPages(world: MockStoryState): AsciiBookPage[] {
  const digest = getEditionDigest(world);
  const latestEvents = world.events.slice(-5).reverse();
  const pages: AsciiBookPage[] = [
    {
      kind: 'ascii',
      pageId: 'edition',
      lines: asciiPanel('ECHOLOG HACKATHON', [
        `EDITION ${world.edition.no} / ${digest.phaseLabel}`,
        `CLOCK    ${formatClock(world.edition.phaseEndsInSeconds)}`,
        `TEAMS    ${digest.teamCount}`,
        `IDEAS    ${digest.ideaCount}`,
        'INPUT    audience idea <= 30 chars',
      ]),
    },
    ...world.teams.map((team) => {
      const idea = team.ideaId ? world.ideas.find((item) => item.ideaId === team.ideaId) : undefined;
      return {
        kind: 'ascii' as const,
        pageId: team.teamId,
        lines: asciiPanel(`[TEAM] ${team.name}`, [
          `IDEA     ${idea?.text ?? 'waiting in pool'}`,
          `FORM     ${team.currentForm}`,
          `PROGRESS ${bar(team.progress)} ${team.progress}%`,
          `BUG      ${team.currentBug}`,
        ]),
      };
    }),
    {
      kind: 'ascii',
      pageId: 'events',
      lines: asciiPanel('[LIVE] EVENT BUS', latestEvents.map((event) => `${event.location} :: ${event.text}`)),
    },
    {
      kind: 'ascii',
      pageId: 'judges',
      lines: asciiPanel('[JUDGES] WAITING ROOM', world.agents
        .filter((agent) => agent.role === 'judge')
        .map((agent) => `${agent.name} :: ${agent.catchphrase}`)),
    },
  ];
  return pages;
}

function asciiPanel(title: string, rows: string[], width = 58): string[] {
  const top = `+${'-'.repeat(width - 2)}+`;
  const titleLine = `| ${fit(title, width - 4)} |`;
  const sep = `+${'='.repeat(width - 2)}+`;
  const body = rows.flatMap((row) => wrap(row, width - 4).map((line) => `| ${fit(line, width - 4)} |`));
  return [top, titleLine, sep, ...body, top];
}

function wrap(text: string, width: number): string[] {
  if (text.length <= width) {
    return [text];
  }
  const lines: string[] = [];
  for (let index = 0; index < text.length; index += width) {
    lines.push(text.slice(index, index + width));
  }
  return lines;
}

function fit(text: string, width: number): string {
  const clipped = text.length > width ? text.slice(0, width) : text;
  return clipped.padEnd(width, ' ');
}

function bar(progress: number): string {
  const blocks = Math.round(progress / 10);
  return `[${'#'.repeat(blocks)}${'.'.repeat(10 - blocks)}]`;
}

function formatClock(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}
