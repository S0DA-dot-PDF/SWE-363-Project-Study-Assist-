import { randomInt } from "node:crypto";

export default function generateJoinCode() {
  return String(randomInt(0, 1_000_000)).padStart(6, "0");
}
