/**
 * Motor Works patent-art launch payoff and engine medals (#416).
 * Pure selectors plus isolated scene markup. Simulation stays in sim.ts.
 */
import { eraBenchmark, type EraId } from "./sim";

export type MedalTier = "bronze" | "silver" | "gold";

export const LIFTOFF_BEAT_MS = 720;
export const LAUNCH_FLIGHT_MS = 2400;

export interface MedalInput {
  leadQuarters: number;
  reliability: number;
  reliabilityMin: number;
  kaboomsThisEra: number;
}

export interface EngineLaunchRecord {
  era: EraId;
  motor: string;
  figLabel: string;
  quarterIndex: number;
  leadQuarters: number;
  altitudeKm: number;
  reliability: number;
  kaboomsThisEra: number;
  medal: MedalTier;
  reachLabel: string;
  sceneTitle: string;
  sceneCopy: string;
}

export interface LaunchSceneCopy {
  figLabel: string;
  title: string;
  copy: string;
  padLabel: string;
}

export interface MissionWallStats {
  medals: EngineLaunchRecord[];
  bestAltitudeKm: number;
  bestLeadQuarters: number;
  bestMotor: string;
  fewestPartsDeleted: number;
  kabooms: number;
}

const ERA_BASE_KM: Record<EraId, number> = {
  1: 120,
  2: 200,
  3: 380,
  4: 410,
  5: 720,
};

const ERA_MIN_KM: Record<EraId, number> = {
  1: 80,
  2: 140,
  3: 250,
  4: 280,
  5: 400,
};

const ERA_MAX_KM: Record<EraId, number> = {
  1: 420,
  2: 480,
  3: 620,
  4: 680,
  5: 2200,
};

const ERA_KM_PER_LEAD: Record<EraId, number> = {
  1: 12,
  2: 14,
  3: 18,
  4: 20,
  5: 35,
};

const SCENE_COPY: Record<EraId, LaunchSceneCopy> = {
  1: {
    figLabel: "FIG. L1 · ISLAND PAD",
    title: "First orbital attempt",
    copy: "Merlin 1A lifts off the island pad. This is the first try at orbit.",
    padLabel: "Island pad",
  },
  2: {
    figLabel: "FIG. L2 · PAD AND DRONE SHIP",
    title: "Liftoff and landing burn",
    copy: "Merlin 1D climbs, then the booster fires a landing burn and comes home.",
    padLabel: "Pad / drone ship",
  },
  3: {
    figLabel: "FIG. L3 · HEAVY-LIFT PAD",
    title: "Heavy-lift orbital burn",
    copy: "Raptor lights a heavy-lift burn and pushes the stack toward orbit.",
    padLabel: "Heavy-lift pad",
  },
  4: {
    figLabel: "FIG. L4 · RAPID CADENCE",
    title: "Full-stack flight",
    copy: "Raptor 2 flies the full stack. Launch, climb, and fly again.",
    padLabel: "Cadence pad",
  },
  5: {
    figLabel: "FIG. L5 · MARS WINDOW",
    title: "Deep-space finale",
    copy: "Raptor 3 lights the grand finale. This motor is built for deep space.",
    padLabel: "Mars-bound pad",
  },
};

export function launchLeadQuarters(
  era: EraId,
  qualificationQuarter: number,
): number {
  return eraBenchmark(era).benchmarkQuarterIndex - qualificationQuarter;
}

export function launchAltitudeKm(era: EraId, leadQuarters: number): number {
  const raw = ERA_BASE_KM[era] + leadQuarters * ERA_KM_PER_LEAD[era];
  if (raw < ERA_MIN_KM[era]) return ERA_MIN_KM[era];
  if (raw > ERA_MAX_KM[era]) return ERA_MAX_KM[era];
  return Math.round(raw);
}

export function visualReach(era: EraId, altitudeKm: number): number {
  const span = ERA_MAX_KM[era] - ERA_MIN_KM[era];
  if (span <= 0) return 0;
  const t = (altitudeKm - ERA_MIN_KM[era]) / span;
  if (t < 0) return 0;
  if (t > 1) return 1;
  return t;
}

export function missionReachLabel(
  era: EraId,
  altitudeKm: number,
  leadQuarters: number,
): string {
  if (era === 1) {
    return altitudeKm >= 200 || leadQuarters >= 6
      ? "Reached orbit"
      : "Climbed toward orbit";
  }
  if (era === 2) {
    return leadQuarters >= 4
      ? "Orbit, then the booster came home"
      : "Booster landing burn";
  }
  if (era === 3) {
    return leadQuarters >= 4 ? "Heavy-lift orbit" : "Heavy-lift climb";
  }
  if (era === 4) {
    return leadQuarters >= 3 ? "Full-stack flight" : "Full-stack climb";
  }
  return leadQuarters >= 4 || altitudeKm >= 1400
    ? "Mars-bound burn"
    : "Deep-space climb";
}

export function engineMedal(input: MedalInput): MedalTier {
  const clean =
    input.reliability >= input.reliabilityMin + 8 && input.kaboomsThisEra === 0;
  if (input.leadQuarters >= 4 && clean) return "gold";
  if (input.leadQuarters >= 0 && input.kaboomsThisEra <= 1) return "silver";
  return "bronze";
}

export function medalLabel(tier: MedalTier): string {
  if (tier === "gold") return "Gold";
  if (tier === "silver") return "Silver";
  return "Bronze";
}

export function medalCopy(
  tier: MedalTier,
  leadQuarters = 0,
  kaboomsThisEra = 0,
): string {
  if (tier === "gold") {
    return "Gold medal — far ahead of SpaceX, and the motor stayed clean.";
  }
  if (tier === "silver") {
    return "Silver medal — you qualified on a strong, steady run.";
  }
  const behind = leadQuarters < 0;
  const tooManyKabooms = kaboomsThisEra > 1;
  if (behind && tooManyKabooms) {
    return "Bronze medal — the engine qualified. Next time, finish earlier and keep Kabooms down.";
  }
  if (tooManyKabooms) {
    return "Bronze medal — the engine qualified. Next time, keep Kabooms down so the motor stays cleaner.";
  }
  if (behind) {
    return "Bronze medal — the engine qualified. Next time, finish earlier than SpaceX.";
  }
  return "Bronze medal — the engine qualified. Next time, keep the motor cleaner.";
}

export function leadCopy(leadQuarters: number): string {
  if (leadQuarters > 0) {
    return leadQuarters === 1
      ? "1 quarter ahead of SpaceX"
      : `${leadQuarters} quarters ahead of SpaceX`;
  }
  if (leadQuarters < 0) {
    const behind = Math.abs(leadQuarters);
    return behind === 1
      ? "1 quarter behind SpaceX"
      : `${behind} quarters behind SpaceX`;
  }
  return "On pace with SpaceX";
}

export function launchSceneCopy(era: EraId): LaunchSceneCopy {
  return SCENE_COPY[era];
}

export function recordEngineLaunch(input: {
  era: EraId;
  qualificationQuarter: number;
  reliability: number;
  kaboomsThisEra: number;
}): EngineLaunchRecord {
  const era = eraBenchmark(input.era);
  const leadQuarters = launchLeadQuarters(input.era, input.qualificationQuarter);
  const altitudeKm = launchAltitudeKm(input.era, leadQuarters);
  const scene = launchSceneCopy(input.era);
  return {
    era: input.era,
    motor: era.motor,
    figLabel: scene.figLabel,
    quarterIndex: input.qualificationQuarter,
    leadQuarters,
    altitudeKm,
    reliability: input.reliability,
    kaboomsThisEra: input.kaboomsThisEra,
    medal: engineMedal({
      leadQuarters,
      reliability: input.reliability,
      reliabilityMin: era.reliabilityMin,
      kaboomsThisEra: input.kaboomsThisEra,
    }),
    reachLabel: missionReachLabel(input.era, altitudeKm, leadQuarters),
    sceneTitle: scene.title,
    sceneCopy: scene.copy,
  };
}

export function bestLaunch(
  records: readonly EngineLaunchRecord[],
): EngineLaunchRecord | null {
  let best: EngineLaunchRecord | null = null;
  for (const record of records) {
    if (!best) {
      best = record;
      continue;
    }
    if (record.altitudeKm > best.altitudeKm) {
      best = record;
      continue;
    }
    if (
      record.altitudeKm === best.altitudeKm &&
      record.leadQuarters > best.leadQuarters
    ) {
      best = record;
    }
  }
  return best;
}

export function missionWallStats(
  records: readonly EngineLaunchRecord[],
  fewestPartsDeleted: number,
  kabooms: number,
): MissionWallStats {
  const best = bestLaunch(records);
  return {
    medals: records.slice(),
    bestAltitudeKm: best?.altitudeKm ?? 0,
    bestLeadQuarters: best?.leadQuarters ?? 0,
    bestMotor: best?.motor ?? "No launch yet",
    fewestPartsDeleted,
    kabooms,
  };
}

export function fewestPartsCopy(deletedSpareCount: number): string {
  if (deletedSpareCount <= 0) {
    return "Fewest parts: every spare part stayed on the motor.";
  }
  if (deletedSpareCount === 1) {
    return "Fewest parts: 1 spare part pulled. A lighter motor flies cleaner.";
  }
  return `Fewest parts: ${deletedSpareCount} spare parts pulled. A lighter motor flies cleaner.`;
}

export function kaboomCopy(kabooms: number): string {
  if (kabooms <= 0) return "Kabooms: 0 — the motor never blew up on the stand.";
  if (kabooms === 1) return "Kabooms: 1 — the motor blew up once on the stand.";
  return `Kabooms: ${kabooms} — times the motor blew up on the stand.`;
}

export function nextLaunchLabel(era: EraId): string {
  return era === 5 ? "See Mission Wall" : "Next Engine";
}

function rocketSvg(era: EraId): string {
  const stackH = era >= 3 ? 142 : 118;
  const stackW = era >= 3 ? 26 : 18;
  const x = 120;
  const y = 226 - stackH;
  return `
    <g class="mw-launch-rocket" data-launch-rocket>
      <rect x="${x - stackW / 2}" y="${y}" width="${stackW}" height="${stackH}" rx="3" fill="#1b2a44" stroke="#8fd4ff" stroke-width="1.4"/>
      <path d="M${x - stackW / 2} ${y + 16} h${stackW}" stroke="#6ec8ff" stroke-width="1"/>
      <path d="M${x} ${y - 16} l${stackW / 2} 16 h-${stackW} z" fill="#243656" stroke="#8fd4ff" stroke-width="1.3"/>
      <rect x="${x - 5}" y="${y + stackH - 18}" width="10" height="18" fill="#3a2a18" stroke="#ffc857" stroke-width="1"/>
      <path class="mw-launch-plume" d="M${x - 8} ${y + stackH} q8 28 16 0" fill="#ffb347" opacity="0.9"/>
      <path class="mw-launch-plume-core" d="M${x - 4} ${y + stackH} q4 18 8 0" fill="#ffe7a8"/>
    </g>
  `;
}

function eraPadArt(era: EraId): string {
  if (era === 1) {
    return `
      <ellipse cx="120" cy="248" rx="78" ry="14" fill="#1a3a32" stroke="#6ec8ff" stroke-width="1"/>
      <path d="M20 250 q40 -10 80 0 t80 0 t60 0" fill="none" stroke="#3d7ea6" stroke-width="1.2"/>
      <rect x="148" y="168" width="8" height="78" fill="none" stroke="#8fd4ff" stroke-width="1.2"/>
      <path d="M148 176 h22 M148 196 h18" stroke="#8fd4ff" stroke-width="1"/>
    `;
  }
  if (era === 2) {
    return `
      <rect x="38" y="236" width="78" height="16" fill="#1b2a44" stroke="#8fd4ff" stroke-width="1.1"/>
      <path d="M42 236 v-18 h10" fill="none" stroke="#8fd4ff" stroke-width="1.1"/>
      <rect x="148" y="232" width="70" height="18" rx="2" fill="#243044" stroke="#ffc857" stroke-width="1.1"/>
      <circle cx="183" cy="241" r="5" fill="none" stroke="#ffc857" stroke-width="0.9"/>
      <text x="183" y="262" text-anchor="middle" fill="#ffc857" font-size="7">DRONE SHIP</text>
      <g class="mw-launch-booster" data-launch-booster>
        <rect x="175" y="158" width="16" height="62" rx="2" fill="#1b2a44" stroke="#8fd4ff" stroke-width="1.2"/>
        <path class="mw-launch-land-burn" d="M177 220 q8 14 12 0" fill="#ffb347"/>
      </g>
    `;
  }
  if (era === 3) {
    return `
      <rect x="58" y="238" width="124" height="14" fill="#1b2a44" stroke="#8fd4ff" stroke-width="1.1"/>
      <rect x="168" y="120" width="10" height="118" fill="none" stroke="#8fd4ff" stroke-width="1.2"/>
      <path d="M168 132 h20 M168 158 h16" stroke="#8fd4ff" stroke-width="1"/>
    `;
  }
  if (era === 4) {
    return `
      <rect x="40" y="238" width="160" height="14" fill="#1b2a44" stroke="#8fd4ff" stroke-width="1.1"/>
      <g opacity="0.45">
        <rect x="62" y="128" width="16" height="110" rx="2" fill="none" stroke="#6ec8ff" stroke-width="1"/>
      </g>
      <rect x="168" y="108" width="10" height="130" fill="none" stroke="#8fd4ff" stroke-width="1.2"/>
    `;
  }
  return `
    <circle cx="196" cy="58" r="18" fill="#8a3b24" stroke="#ffc857" stroke-width="1.1"/>
    <circle cx="190" cy="54" r="4" fill="#c46a3a" opacity="0.7"/>
    <rect x="52" y="238" width="136" height="14" fill="#1b2a44" stroke="#8fd4ff" stroke-width="1.1"/>
    <rect x="166" y="96" width="10" height="142" fill="none" stroke="#8fd4ff" stroke-width="1.2"/>
  `;
}

export function launchStageSvg(record: EngineLaunchRecord): string {
  const reach = visualReach(record.era, record.altitudeKm);
  return `
    <svg class="mw-launch-svg" viewBox="0 0 240 270" role="img" aria-label="${record.sceneTitle}">
      <defs>
        <pattern id="mw-launch-grid" width="12" height="12" patternUnits="userSpaceOnUse">
          <path d="M 12 0 L 0 0 0 12" fill="none" stroke="#1b3a5a" stroke-width="0.6"/>
        </pattern>
      </defs>
      <rect width="240" height="270" fill="#071526"/>
      <rect width="240" height="270" fill="url(#mw-launch-grid)"/>
      ${eraPadArt(record.era)}
      <g class="mw-launch-flight" style="--mw-reach:${reach.toFixed(3)}">
        ${rocketSvg(record.era)}
      </g>
    </svg>
  `;
}

export function renderLaunchHtml(
  record: EngineLaunchRecord,
  opts: { skipReady: boolean; altitudeKm: number },
): string {
  const nextLabel = nextLaunchLabel(record.era);
  return `
    <div class="mw-shell mw-launch" id="mw-launch" data-launch-era="${record.era}" data-medal="${record.medal}">
      <header class="mw-top">
        <p class="mw-kicker">${record.motor} qualified</p>
        <div class="mw-top-actions">
          <button type="button" class="mw-mute" id="mw-mute">Sound on</button>
          <button type="button" class="mw-exit" id="mw-exit">Exit</button>
        </div>
      </header>
      <div class="mw-launch-stage">
        ${launchStageSvg(record)}
        <p class="mw-fig-badge">${record.figLabel}</p>
      </div>
      <div class="mw-launch-readout">
        <p class="mw-launch-alt" id="mw-launch-alt" aria-live="polite">Altitude ${opts.altitudeKm} km</p>
        <p class="mw-launch-reach" id="mw-launch-reach">${record.reachLabel}</p>
        <p class="mw-launch-lead">${leadCopy(record.leadQuarters)}</p>
        <p class="mw-launch-medal is-${record.medal}" id="mw-launch-medal">${medalLabel(record.medal)} medal</p>
        <p class="mw-launch-copy">${record.sceneCopy}</p>
        <p class="mw-hint">${medalCopy(record.medal, record.leadQuarters, record.kaboomsThisEra)}</p>
      </div>
      <button type="button" class="mw-primary" id="mw-launch-next" ${
        opts.skipReady ? "" : "disabled"
      }>${nextLabel}</button>
    </div>
  `;
}

export function renderMissionWallHtml(input: {
  stats: MissionWallStats;
  speedRecordLine: string;
  finishLine: string;
}): string {
  const { stats } = input;
  const medals = [1, 2, 3, 4, 5]
    .map((era) => {
      const record = stats.medals.find((item) => item.era === era);
      if (!record) {
        return `<li class="mw-wall-medal" data-medal-era="${era}">
          <span>Era ${era}</span>
          <strong>No medal</strong>
        </li>`;
      }
      return `<li class="mw-wall-medal is-${record.medal}" data-medal-era="${record.era}" data-medal="${record.medal}">
        <span>${record.motor}</span>
        <strong>${medalLabel(record.medal)}</strong>
        <em>${record.altitudeKm} km · ${leadCopy(record.leadQuarters)}</em>
      </li>`;
    })
    .join("");
  return `
    <div class="mw-shell mw-victory mw-mission-wall" id="mw-mission-wall">
      <header class="mw-top">
        <p class="mw-kicker">Mission Wall · Finale Flight</p>
        <button type="button" class="mw-exit" id="mw-exit">Exit</button>
      </header>
      <div class="mw-victory-card mw-wall-card">
        <p class="mw-fig-badge">FIG. 5 · RAPTOR 3</p>
        <h1>All five engines flew</h1>
        <p>${input.finishLine}</p>
        <ol class="mw-wall-medals" aria-label="Engine medals">
          ${medals}
        </ol>
        <p id="mw-wall-best-launch">Best launch: <strong>${stats.bestAltitudeKm} km</strong> · ${leadCopy(stats.bestLeadQuarters)} · ${stats.bestMotor}</p>
        <p id="mw-wall-speed">${input.speedRecordLine}</p>
        <p id="mw-wall-parts">${fewestPartsCopy(stats.fewestPartsDeleted)}</p>
        <p id="mw-wall-kabooms">${kaboomCopy(stats.kabooms)}</p>
      </div>
      <div class="mw-wall-actions">
        <button type="button" class="mw-primary" id="mw-fly-again">Fly Again</button>
        <button type="button" class="mw-secondary" id="mw-done">Back to Arcade</button>
      </div>
    </div>
  `;
}

export interface LaunchPlaybackHandle {
  stop: () => void;
}

export function startLaunchPlayback(
  root: HTMLElement,
  record: EngineLaunchRecord,
  opts: {
    reducedMotion: boolean;
    paused: boolean;
    onSkipReady: () => void;
  },
): LaunchPlaybackHandle {
  const alt = root.querySelector<HTMLElement>("#mw-launch-alt");
  const next = root.querySelector<HTMLButtonElement>("#mw-launch-next");
  const flight = root.querySelector<HTMLElement>(".mw-launch-flight");
  let raf = 0;
  let beatTimer: number | null = null;
  let stopped = false;

  const setAltitude = (km: number) => {
    if (alt) alt.textContent = `Altitude ${Math.round(km)} km`;
  };

  const enableSkip = () => {
    if (stopped) return;
    if (next) next.disabled = false;
    opts.onSkipReady();
  };

  if (opts.reducedMotion || opts.paused) {
    setAltitude(record.altitudeKm);
    flight?.classList.add("is-settled");
    root.querySelector(".mw-launch")?.classList.add("is-settled");
    enableSkip();
    return {
      stop: () => {
        stopped = true;
      },
    };
  }

  root.querySelector(".mw-launch")?.classList.add("is-flying");
  const started = performance.now();
  const tick = (now: number) => {
    if (stopped) return;
    const t = Math.min(1, (now - started) / LAUNCH_FLIGHT_MS);
    const eased = 1 - (1 - t) * (1 - t);
    setAltitude(record.altitudeKm * eased);
    if (t < 1) raf = requestAnimationFrame(tick);
    else setAltitude(record.altitudeKm);
  };
  raf = requestAnimationFrame(tick);
  beatTimer = window.setTimeout(enableSkip, LIFTOFF_BEAT_MS);

  return {
    stop: () => {
      stopped = true;
      if (raf) cancelAnimationFrame(raf);
      if (beatTimer != null) window.clearTimeout(beatTimer);
    },
  };
}
