export default function canJoinMatch(match) {
  return match?.status === "waiting" || match?.status === "in-progress";
}