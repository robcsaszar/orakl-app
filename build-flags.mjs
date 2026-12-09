// WHY: docs/adr/0046-build-script-and-tooling-rules.md
export const BUILD_FLAGS = [
  "SKY",
  "BIRDS",
  "PLAYER_EMOTES",
  "SIGNUP_ROLE_SELECTION",
  "WIP_QUESTION_TYPES",
];

export function buildFlagDefines(env = process.env) {
  return Object.fromEntries(
    BUILD_FLAGS.map((name) => [
      `__FEATURE_${name}__`,
      JSON.stringify(env[`BUILD_FEATURE_${name}`] === "true"),
    ]),
  );
}
