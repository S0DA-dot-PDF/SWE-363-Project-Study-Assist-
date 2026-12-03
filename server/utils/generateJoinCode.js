import { randomInt } from "node:crypto";

const CHARACTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
const CODE_LENGTH = 8;

// Generate a secure random alphanumeric joining code
const generateJoinCode = () => {
  let code = "";

  for (let i = 0; i < CODE_LENGTH; i++) {
    const randomIndex = randomInt(CHARACTERS.length);
    code += CHARACTERS[randomIndex];
  }

  return code;
};

export default generateJoinCode;
