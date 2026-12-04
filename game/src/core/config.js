// Static tuning for Aurora Drift. One place for every number the design leans on.
// Aurora Drift — core/config.js
export const CONFIG = {
  viewW: 1280,
  viewH: 720,
  /** world units per screen at zoom 1 */
  worldSize: 6400,
  defaultSeed: 7,
  // --- ship ---
  thrustAccel: 170,      // px/s^2 at full thrust
  thrustFuel: 0.7,       // fuel/s at full thrust
  brakeAccel: 260,
  drag: 0.10,            // 1/s velocity damping (light drift remains)
  maxSpeed: 330,
  turnRate: 3.4,         // rad/s
  shipRadius: 14,
  // --- resources ---
  fuelMax: 100,
  hullMax: 100,
  jumpFuel: 20,
  scanFuel: 1,           // per pulse
  // --- scan ---
  scanRange: 460,        // base pulse reach (px)
  scanSeconds: 1.4,      // pulse travel time
  scanRate: 0.85,        // progress/s at point blank, falls with distance
  // --- gravity ---
  gravityG: 6000,        // G * mass scale for planets (thrust 170 must beat the cap)
  gravityCap: 55,         // max accel from one body — low enough to hold a scan near a planet
  starMass: 20000,       // the star's mass for gravity
  // --- hazards ---
  asteroidDamage: 8,
  planetDamage: 10,      // hitting a planet
  starDamage: 20,        // flying into the star
  radiationDps: 2.2,     // hull/s inside a radiation zone without shield
  flareWarnSeconds: 6,
  // --- economy ---
  refuelPrice: 0.3,      // credits per 1 fuel
  repairPrice: 0.5,      // credits per 1 hull
  // --- time ---
  secondsPerHour: 20,    // mission clock speed
  // --- win ---
  atlasTotal: 12,
  lane2Need: 2,          // discoveries to open lane to Ember Belt
  lane3Need: 6,          // discoveries to open lane to Veiled Deep
  // --- feel ---
  cameraLerp: 5,
};
