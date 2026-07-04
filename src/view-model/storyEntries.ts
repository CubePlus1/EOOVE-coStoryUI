import type { Act, MockStoryState } from '../mock/story';

export interface StoryEntry {
  id: number;
  title: string;
  text: string;
  chronicle: string;
  type: Act['type'];
  involved: string[];
}

export function toStoryEntry(act: Act): StoryEntry {
  return {
    id: act.id,
    title: `线索 ${act.seq}`,
    text: act.narrative,
    chronicle: act.chronicle,
    type: act.type,
    involved: act.involved,
  };
}

export function getStoryFlowEntries(story: MockStoryState, limit = 8): StoryEntry[] {
  return story.acts.slice(-limit).map(toStoryEntry);
}

export function getWallStoryEntries(story: MockStoryState, limit = 5): StoryEntry[] {
  return story.acts.slice(-limit).map(toStoryEntry);
}

export function getPersonalStoryEntries(
  story: MockStoryState,
  charId: string,
  limit = 6,
): StoryEntry[] {
  return story.acts
    .filter((act) => act.involved.includes(charId))
    .slice(-limit)
    .map(toStoryEntry);
}
