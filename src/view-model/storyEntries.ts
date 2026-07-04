import type { MockStoryState, RepairRule, RepairStory, StoryMember, StorySegment } from '../mock/story';

export interface StoryEntry {
  id: number;
  title: string;
  incident: string;
  rule: string;
  segments: StorySegment[];
  members: StoryMember[];
}

export interface RepairLedger {
  repaired: number;
  total: number;
  latestRule?: string;
  rules: RepairRule[];
  isFinale: boolean;
}

export function toStoryEntry(story: RepairStory): StoryEntry {
  return {
    id: story.id,
    title: `修复报告 ${story.id}`,
    incident: story.incident,
    rule: story.rule,
    segments: story.segments,
    members: story.members,
  };
}

export function getStoryFlowEntries(story: MockStoryState, limit = 8): StoryEntry[] {
  return story.stories.slice(-limit).map(toStoryEntry);
}

export function getWallStoryEntries(story: MockStoryState, limit = 5): StoryEntry[] {
  return getStoryFlowEntries(story, limit);
}

export function getPersonalStoryEntries(
  story: MockStoryState,
  charId: string,
  limit = 6,
): StoryEntry[] {
  return story.stories
    .filter((entry) => entry.members.some((member) => member.charId === charId))
    .slice(-limit)
    .map(toStoryEntry);
}

export function getRepairLedger(story: MockStoryState): RepairLedger {
  return {
    repaired: story.world.repairCount,
    total: story.world.finaleTarget,
    latestRule: story.rules.at(-1)?.text,
    rules: story.rules,
    isFinale: story.world.phase === 'finale',
  };
}
