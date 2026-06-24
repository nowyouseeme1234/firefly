import Phaser from "phaser";
import type { MissionNode, PlotGrowth, GrowthStage } from "@/types/game";

// ============================================================================
// VISUAL CONSTANTS — low-poly / geometric palette
// ============================================================================

const PALETTE = {
  skyTop: 0x0d1b1e,
  skyBottom: 0x142a26,
  groundFar: 0x1c3a2f,
  groundNear: 0x234a3a,
  soil: 0x3a2d1f,
  soilDark: 0x2a1f15,
  seedColor: 0xc9a86a,
  sproutGreen: 0x6fdc8c,
  saplingGreen: 0x3fae6a,
  treeTrunk: 0x5a3d28,
  treeCanopyDark: 0x1f6b46,
  treeCanopyMid: 0x2f9e62,
  treeCanopyLight: 0x4fc481,
  weedBrown: 0x6b5a3a,
  weedDeadGreen: 0x4a5a3a,
  pathLine: 0x2faeb8,
  glowCyan: 0x4fe3ff,
  locked: 0x2a2f33,
  lockedGlow: 0x3a4046,
} as const;

const PLOT_RADIUS = 64;

// ============================================================================
// PUBLIC SCENE DATA CONTRACT — what React passes in / reads out
// ============================================================================

export interface FarmSceneData {
  missions: MissionNode[];
  plots: Record<string, PlotGrowth>;
  unlockedMissionIds: Set<string>;
  completedMissionIds: Set<string>;
  activeMissionId: string | null;
  onPlotSelected: (missionId: string) => void;
}

export class FarmScene extends Phaser.Scene {
  private sceneData!: FarmSceneData;
  private plotContainers: Map<string, Phaser.GameObjects.Container> = new Map();
  private windTime = 0;

  constructor() {
    super({ key: "FarmScene" });
  }

  init(data: FarmSceneData) {
    this.sceneData = data;
    this.plotContainers.clear();
  }

  create() {
    const { width, height } = this.scale;
    this.drawBackground(width, height);
    this.drawGround(width, height);
    this.drawConnections(width, height);
    this.drawPlots(width, height);

    this.scale.off("resize", this.handleResize, this);
    this.scale.on("resize", this.handleResize, this);
  }

  update(_time: number, delta: number) {
    this.windTime += delta * 0.001;
    // gentle sway on canopies for life-like feel
    this.plotContainers.forEach((container, missionId) => {
      const plot = this.sceneData.plots[missionId];
      if (!plot) return;
      if (plot.stage === "tree" || plot.stage === "grove" || plot.stage === "forest") {
        const canopy = container.getByName("canopy") as
          | Phaser.GameObjects.Container
          | null;
        if (canopy) {
          canopy.setRotation(Math.sin(this.windTime + container.x * 0.01) * 0.02);
        }
      }
      if (plot.stage === "sprout" || plot.stage === "sapling") {
        const sway = container.getByName("plant") as
          | Phaser.GameObjects.Container
          | null;
        if (sway) {
          sway.setRotation(Math.sin(this.windTime * 1.5 + container.x * 0.02) * 0.04);
        }
      }
    });
  }

  private handleResize(gameSize: Phaser.Structs.Size) {
    const { width, height } = gameSize;
    this.cameras.resize(width, height);
    this.children.removeAll();
    this.plotContainers.clear();
    this.drawBackground(width, height);
    this.drawGround(width, height);
    this.drawConnections(width, height);
    this.drawPlots(width, height);
  }

  // --------------------------------------------------------------------------
  // BACKGROUND
  // --------------------------------------------------------------------------

  private drawBackground(width: number, height: number) {
    const sky = this.add.graphics();
    sky.fillGradientStyle(
      PALETTE.skyTop,
      PALETTE.skyTop,
      PALETTE.skyBottom,
      PALETTE.skyBottom,
      1
    );
    sky.fillRect(0, 0, width, height);

    // distant low-poly hills, geometric triangles
    const hillColors = [PALETTE.groundFar, PALETTE.groundNear];
    for (let layer = 0; layer < 2; layer++) {
      const hillGfx = this.add.graphics();
      hillGfx.fillStyle(hillColors[layer], 0.5 + layer * 0.2);
      const baseY = height * (0.55 + layer * 0.12);
      const segments = 6;

      const ridgePoints: { x: number; y: number }[] = [];
      for (let i = 0; i <= segments; i++) {
        const x = (width / segments) * i;
        const variance = Math.sin(i * 1.7 + layer * 3) * 30 * (layer + 1);
        ridgePoints.push({ x, y: baseY + variance });
      }

      const polygon: { x: number; y: number }[] = [
        { x: 0, y: height },
        ...ridgePoints,
        { x: width, y: height },
      ];
      hillGfx.fillPoints(polygon, true);
    }

    // subtle star/particle dots for atmosphere
    for (let i = 0; i < 24; i++) {
      const dot = this.add.circle(
        Math.random() * width,
        Math.random() * height * 0.4,
        Math.random() * 1.5 + 0.5,
        PALETTE.glowCyan,
        0.4
      );
      this.tweens.add({
        targets: dot,
        alpha: { from: 0.1, to: 0.6 },
        duration: 1500 + Math.random() * 2000,
        yoyo: true,
        repeat: -1,
      });
    }
  }

  private drawGround(width: number, height: number) {
    const ground = this.add.graphics();
    ground.fillStyle(PALETTE.soil, 1);
    ground.fillRect(0, height * 0.68, width, height * 0.32);

    // low-poly soil texture: scattered darker triangles
    ground.fillStyle(PALETTE.soilDark, 0.4);
    for (let i = 0; i < 18; i++) {
      const x = Math.random() * width;
      const y = height * 0.7 + Math.random() * height * 0.28;
      const size = 14 + Math.random() * 18;
      ground.fillTriangle(
        x,
        y,
        x + size,
        y + size * 0.4,
        x - size * 0.6,
        y + size
      );
    }
  }

  private drawConnections(width: number, height: number) {
    const { missions, completedMissionIds } = this.sceneData;
    const line = this.add.graphics();

    missions.forEach((mission) => {
      mission.prerequisites.forEach((prereqId) => {
        const prereq = missions.find((m) => m.id === prereqId);
        if (!prereq) return;

        const x1 = (prereq.treeX / 100) * width;
        const y1 = (prereq.treeY / 100) * height;
        const x2 = (mission.treeX / 100) * width;
        const y2 = (mission.treeY / 100) * height;

        const isActivePath = completedMissionIds.has(prereqId);
        line.lineStyle(
          isActivePath ? 3 : 2,
          isActivePath ? PALETTE.pathLine : PALETTE.locked,
          isActivePath ? 0.8 : 0.35
        );
        line.beginPath();
        line.moveTo(x1, y1);
        line.lineTo(x2, y2);
        line.strokePath();
      });
    });
  }

  // --------------------------------------------------------------------------
  // PLOTS — one per mission node, rendered at its own growth stage
  // --------------------------------------------------------------------------

  private drawPlots(width: number, height: number) {
    const { missions, plots, unlockedMissionIds, activeMissionId } =
      this.sceneData;

    missions.forEach((mission) => {
      const plot = plots[mission.id] ?? {
        nodeId: mission.id,
        stage: "seed" as const,
        progress: 0,
        isOvergrown: false,
        lastPracticedAt: Date.now(),
        gridX: mission.treeX,
        gridY: mission.treeY,
      };
      const x = (mission.treeX / 100) * width;
      const y = (mission.treeY / 100) * height;
      const isUnlocked = unlockedMissionIds.has(mission.id);
      const isActive = activeMissionId === mission.id;

      const container = this.add.container(x, y);

      if (!isUnlocked) {
        this.renderLockedPlot(container);
      } else {
        this.renderGroundPatch(container, plot.isOvergrown);
        this.renderGrowthStage(container, plot.stage);
        if (plot.isOvergrown) this.renderWeeds(container);
      }

      this.renderLabel(container, mission, isUnlocked);

      if (isActive) {
        this.renderActiveRing(container);
      }

      // interactive hit area
      const hitZone = this.add.circle(0, 0, PLOT_RADIUS, 0xffffff, 0);
      hitZone.setInteractive({ useHandCursor: true });
      hitZone.on("pointerover", () => {
        if (isUnlocked) container.setScale(1.08);
      });
      hitZone.on("pointerout", () => container.setScale(1));
      hitZone.on("pointerdown", () => {
        if (isUnlocked) this.sceneData.onPlotSelected(mission.id);
      });
      container.add(hitZone);

      this.plotContainers.set(mission.id, container);
    });
  }

  private renderLockedPlot(container: Phaser.GameObjects.Container) {
    const circle = this.add.circle(0, 0, PLOT_RADIUS * 0.55, PALETTE.locked, 1);
    circle.setStrokeStyle(2, PALETTE.lockedGlow, 0.6);
    const lock = this.add.graphics();
    lock.fillStyle(PALETTE.lockedGlow, 0.9);
    lock.fillRoundedRect(-10, -2, 20, 16, 3);
    lock.lineStyle(3, PALETTE.lockedGlow, 0.9);
    lock.strokeCircle(0, -6, 8);
    container.add([circle, lock]);
  }

  private renderGroundPatch(
    container: Phaser.GameObjects.Container,
    overgrown: boolean
  ) {
    const patch = this.add.ellipse(
      0,
      18,
      PLOT_RADIUS * 1.5,
      PLOT_RADIUS * 0.6,
      overgrown ? PALETTE.weedBrown : PALETTE.soilDark,
      0.9
    );
    container.add(patch);
  }

  private renderWeeds(container: Phaser.GameObjects.Container) {
    const weedGfx = this.add.graphics();
    weedGfx.fillStyle(PALETTE.weedDeadGreen, 0.85);
    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2;
      const wx = Math.cos(angle) * 38;
      const wy = 18 + Math.sin(angle) * 14;
      weedGfx.fillTriangle(wx, wy, wx - 4, wy - 16, wx + 4, wy - 16);
    }
    container.add(weedGfx);
  }

  private renderGrowthStage(
    container: Phaser.GameObjects.Container,
    stage: GrowthStage
  ) {
    switch (stage) {
      case "seed":
        this.renderSeed(container);
        break;
      case "sprout":
        this.renderSprout(container);
        break;
      case "sapling":
        this.renderSapling(container);
        break;
      case "tree":
        this.renderTree(container, 1);
        break;
      case "grove":
        this.renderGrove(container);
        break;
      case "forest":
        this.renderForest(container);
        break;
    }
  }

  private renderSeed(container: Phaser.GameObjects.Container) {
    const seed = this.add.ellipse(0, 14, 14, 18, PALETTE.seedColor, 1);
    seed.setStrokeStyle(2, PALETTE.soilDark, 0.6);
    this.tweens.add({
      targets: seed,
      y: { from: 14, to: 10 },
      duration: 1800,
      yoyo: true,
      repeat: -1,
      ease: "Sine.easeInOut",
    });
    container.add(seed);
  }

  private renderSprout(container: Phaser.GameObjects.Container) {
    const plantGroup = this.add.container(0, 12);
    const stem = this.add.graphics();
    stem.lineStyle(4, PALETTE.sproutGreen, 1);
    stem.beginPath();
    stem.moveTo(0, 0);
    stem.lineTo(0, -22);
    stem.strokePath();

    const leafLeft = this.add.triangle(
      -2,
      -18,
      0,
      0,
      -14,
      -8,
      -2,
      -14,
      PALETTE.sproutGreen,
      1
    );
    const leafRight = this.add.triangle(
      2,
      -16,
      0,
      0,
      14,
      -6,
      2,
      -12,
      PALETTE.sproutGreen,
      1
    );

    plantGroup.add([stem, leafLeft, leafRight]);
    plantGroup.setName("plant");
    container.add(plantGroup);
  }

  private renderSapling(container: Phaser.GameObjects.Container) {
    const plantGroup = this.add.container(0, 18);
    const trunk = this.add.graphics();
    trunk.fillStyle(PALETTE.treeTrunk, 1);
    trunk.fillRect(-3, -34, 6, 34);

    const canopy = this.add.graphics();
    canopy.fillStyle(PALETTE.saplingGreen, 1);
    // low-poly canopy: cluster of triangles
    canopy.fillTriangle(0, -34, -20, -16, 20, -16);
    canopy.fillTriangle(-12, -44, -26, -26, 2, -26);
    canopy.fillTriangle(12, -44, -2, -26, 26, -26);

    plantGroup.add([trunk, canopy]);
    plantGroup.setName("plant");
    container.add(plantGroup);
  }

  private renderTree(container: Phaser.GameObjects.Container, scale = 1) {
    const treeGroup = this.add.container(0, 14);
    const trunk = this.add.graphics();
    trunk.fillStyle(PALETTE.treeTrunk, 1);
    trunk.fillRect(-5 * scale, -54 * scale, 10 * scale, 54 * scale);

    const canopy = this.add.container(0, 0);
    const canopyGfx = this.add.graphics();
    canopyGfx.fillStyle(PALETTE.treeCanopyDark, 1);
    canopyGfx.fillTriangle(
      0,
      -50 * scale,
      -34 * scale,
      -16 * scale,
      34 * scale,
      -16 * scale
    );
    canopyGfx.fillStyle(PALETTE.treeCanopyMid, 1);
    canopyGfx.fillTriangle(
      0,
      -68 * scale,
      -26 * scale,
      -40 * scale,
      26 * scale,
      -40 * scale
    );
    canopyGfx.fillStyle(PALETTE.treeCanopyLight, 1);
    canopyGfx.fillTriangle(
      0,
      -86 * scale,
      -16 * scale,
      -62 * scale,
      16 * scale,
      -62 * scale
    );
    canopy.add(canopyGfx);
    canopy.setName("canopy");

    treeGroup.add([trunk, canopy]);
    container.add(treeGroup);
  }

  private renderGrove(container: Phaser.GameObjects.Container) {
    // central tree plus 2-3 smaller offshoot trees around it
    this.renderTree(container, 1);
    const offsets = [
      { x: -36, y: 22, scale: 0.55 },
      { x: 34, y: 26, scale: 0.5 },
    ];
    offsets.forEach((offset) => {
      const sub = this.add.container(offset.x, offset.y);
      this.renderTree(sub, offset.scale);
      container.add(sub);
    });
  }

  private renderForest(container: Phaser.GameObjects.Container) {
    this.renderTree(container, 1.1);
    const offsets = [
      { x: -42, y: 18, scale: 0.55 },
      { x: 40, y: 22, scale: 0.5 },
      { x: -22, y: 32, scale: 0.4 },
      { x: 24, y: 36, scale: 0.42 },
    ];
    offsets.forEach((offset) => {
      const sub = this.add.container(offset.x, offset.y);
      this.renderTree(sub, offset.scale);
      container.add(sub);
    });

    // golden glow ring beneath a completed forest — visual reward
    const glow = this.add.circle(0, 28, PLOT_RADIUS * 0.9, PALETTE.glowCyan, 0.08);
    container.addAt(glow, 0);
  }

  private renderActiveRing(container: Phaser.GameObjects.Container) {
    const ring = this.add.circle(0, 0, PLOT_RADIUS * 0.95, 0x000000, 0);
    ring.setStrokeStyle(2.5, PALETTE.glowCyan, 0.9);
    this.tweens.add({
      targets: ring,
      scale: { from: 1, to: 1.12 },
      alpha: { from: 0.9, to: 0.3 },
      duration: 1200,
      yoyo: true,
      repeat: -1,
      ease: "Sine.easeInOut",
    });
    container.add(ring);
  }

  private renderLabel(
    container: Phaser.GameObjects.Container,
    mission: MissionNode,
    isUnlocked: boolean
  ) {
    const label = this.add.text(0, PLOT_RADIUS * 0.85, mission.codename, {
      fontFamily: "'JetBrains Mono', monospace",
      fontSize: "11px",
      color: isUnlocked ? "#9fe8d8" : "#5a6166",
      align: "center",
    });
    label.setOrigin(0.5, 0);
    container.add(label);
  }
}
