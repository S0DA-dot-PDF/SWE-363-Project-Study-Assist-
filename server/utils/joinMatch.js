import canJoinMatch from "./canJoinMatch.js";

export default function joinMatch(match, player) {
  if (!canJoinMatch(match)) return null;

  if (match.players.some((p) => p.id === player.id)) {
    return match;
  }

  return {
    ...match,
    players: [...match.players, { id: player.id, name: player.name }],
  };
}