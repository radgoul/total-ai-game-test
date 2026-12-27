// ============================================================
// Sky Hop settings. Change a number, save, reload the page.
// ============================================================
export const SET = {
  runSpeed: 7.2,          // how fast you run
  groundAccel: 62,        // how quickly you reach full speed
  groundStop: 55,         // how quickly you stop
  airAccel: 34,           // steering in the air
  airStop: 10,
  jump: 10.4,             // jump strength
  riseGravity: 24,        // pull while going up with jump held (higher = lower jump)
  cutGravity: 58,         // pull when jump is let go early (short hop)
  fallGravity: 36,        // pull while falling
  maxFall: 26,
  glideSpeed: 8.8,        // forward speed on the paper plane
  glideSink: 1.9,         // how fast the paper plane sinks
  fanLift: 7.5,           // how fast a giant fan carries you up
  springJump: 16.4,       // jack-in-the-box launch
  coyote: 0.12,           // you can still jump this long after leaving an edge
  buffer: 0.14,           // pressing jump this early still counts
  crumbleDelay: 0.6,      // a loose crate holds this long
  crumbleBack: 2.6,       // and comes back after this long
  cameraDistance: 9.2,
  cameraHeight: 4.7,
  music: 0.5,             // 0 to 1
  sounds: 0.9,
};
