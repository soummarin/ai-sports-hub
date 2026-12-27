import type { Sport } from "@/lib/sports/types";
import type { Favorite } from "@/hooks/use-favorites";
import type { ActivitySnapshot } from "@/lib/activity";

export type Achievement = {
  id: string;
  title: string;
  desc: string;
  detail: string;
  icon: string;
  unlocked: boolean;
  progress?: { current: number; goal: number };
};

export function computeAchievements(opts: {
  favorites: Favorite[];
  sportsTracked: Sport[];
  joinedAt?: string | null;
  visits?: number;
  activity?: ActivitySnapshot;
}): Achievement[] {
  const { favorites, sportsTracked, joinedAt, visits = 1, activity } = opts;
  const count = favorites.length;
  const sportsCount = sportsTracked.length;
  const chats = activity?.chats ?? 0;
  const predictions = activity?.predictions ?? 0;
  const fantasy = activity?.fantasy ?? 0;
  const debates = activity?.debates ?? 0;

  const daysActive = joinedAt
    ? Math.max(1, Math.floor((Date.now() - new Date(joinedAt).getTime()) / 86_400_000))
    : 1;

  return [
    {
      id: "first-pick",
      title: "First Pick",
      desc: "Add your first favorite",
      detail:
        "Pick any team, driver, or fighter you follow. Your favorites tune the home feed and AI answers.",
      icon: "◆",
      unlocked: count >= 1,
      progress: { current: Math.min(count, 1), goal: 1 },
    },
    {
      id: "fan-dna",
      title: "Fan DNA Locked",
      desc: "Pick 5 favorites across any sport",
      detail: "Five favorites give Sports GPT context about what you follow.",
      icon: "▲",
      unlocked: count >= 5,
      progress: { current: Math.min(count, 5), goal: 5 },
    },
    {
      id: "all-sports",
      title: "Multi-Sport Mind",
      desc: "Follow all 4 sports",
      detail: "Add at least one favorite in Football, F1, NBA, and UFC.",
      icon: "✦",
      unlocked: sportsCount >= 4,
      progress: { current: sportsCount, goal: 4 },
    },
    {
      id: "deep-roster",
      title: "Deep Roster",
      desc: "Curate 10+ favorites",
      detail: "A deeper list means more of your feed is about teams you follow.",
      icon: "❖",
      unlocked: count >= 10,
      progress: { current: Math.min(count, 10), goal: 10 },
    },
    {
      id: "first-question",
      title: "First Question",
      desc: "Ask Sports GPT anything",
      detail: "Send your first message to the AI analyst on the chat page.",
      icon: "✸",
      unlocked: chats >= 1,
      progress: { current: Math.min(chats, 1), goal: 1 },
    },
    {
      id: "chatterbox",
      title: "Chatterbox",
      desc: "Send 25 AI messages",
      detail: "Keep the conversation going with Sports GPT.",
      icon: "✺",
      unlocked: chats >= 25,
      progress: { current: Math.min(chats, 25), goal: 25 },
    },
    {
      id: "prophet",
      title: "Prophet",
      desc: "Record 5 community picks",
      detail: "Join the community ranking and record picks on the Predictions page.",
      icon: "◉",
      unlocked: predictions >= 5,
      progress: { current: Math.min(predictions, 5), goal: 5 },
    },
    {
      id: "fantasy-gm",
      title: "Fantasy GM",
      desc: "Save your squad 10 times",
      detail: "Every saved change to your Fantasy draft counts.",
      icon: "⬡",
      unlocked: fantasy >= 10,
      progress: { current: Math.min(fantasy, 10), goal: 10 },
    },
    {
      id: "debater",
      title: "Hot Take Artist",
      desc: "Cast 4 debate votes",
      detail: "Pick a side on community debates to unlock.",
      icon: "✪",
      unlocked: debates >= 4,
      progress: { current: Math.min(debates, 4), goal: 4 },
    },
    {
      id: "early-adopter",
      title: "Early Adopter",
      desc: "Member of Ultimate Fan AI",
      detail: "Granted automatically — thanks for being here early.",
      icon: "★",
      unlocked: true,
    },
    {
      id: "veteran",
      title: "Veteran Fan",
      desc: "Active for 7 days",
      detail: "Unlocks a week after you create your account.",
      icon: "⬢",
      unlocked: daysActive >= 7,
      progress: { current: Math.min(daysActive, 7), goal: 7 },
    },
    {
      id: "explorer",
      title: "Explorer",
      desc: "Visit the app 10 times",
      detail: "Every session you open the profile counts as a visit.",
      icon: "◈",
      unlocked: visits >= 10,
      progress: { current: Math.min(visits, 10), goal: 10 },
    },
  ];
}
