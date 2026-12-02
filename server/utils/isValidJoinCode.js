export default function isValidJoinCode(code) {
  return typeof code === "string" && /^[0-9]{6}$/.test(code);
}
