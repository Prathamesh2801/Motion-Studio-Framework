import {
  CloudSlash,
  VialsVerdict,
  ChartArrow,
  DocVerified,
  Cylinder90,
  DropletBeads,
  VialsSealed,
  FourVialsRise,
  DispenserPour,
  VialCapSlide,
  ShieldDrop,
  GearsTurn,
  ConnectorCharge,
  SyringePress,
  CylinderSqueeze,
  HandCross,
  ToothVsSyringe,
  ShieldCheck,
  GoldCapsDrop,
  VialSqueeze,
  VialBandsFit,
  TwinVialsClink,
  TealPour,
  NeonChip,
  ScissorsSnip,
  ICON_DURATION,
  SNIP_DURATION,
} from "./icon-animations/index.jsx";

/**
 * Every video this repo can render. `Root.jsx` maps over this list.
 *
 * An explicit array, not a glob: Remotion bundles statically, so a dynamic
 * import from a directory listing works in Studio but fails on render.
 *
 *   id          Composition id base; each format becomes `${id}-${Format}`.
 *   component   The film's root component.
 *   theme       Optional brand theme, injected by `registerProject`.
 *   formats     Which formats to emit (see framework/formats).
 *   duration    Frames, or `(fps) => frames` when a timeline derives it.
 *   folder      Studio sidebar grouping.
 *   schema / defaultProps   Optional, for the Studio props panel.
 */
export const PROJECTS = [
  ...[
    ["CloudSlash", CloudSlash],
    ["VialsVerdict", VialsVerdict],
    ["ChartArrow", ChartArrow],
    ["DocVerified", DocVerified],
    ["Cylinder90", Cylinder90],
    ["DropletBeads", DropletBeads],
    ["VialsSealed", VialsSealed],
    ["FourVialsRise", FourVialsRise],
    ["DispenserPour", DispenserPour],
    ["VialCapSlide", VialCapSlide],
    ["ShieldDrop", ShieldDrop],
    ["GearsTurn", GearsTurn],
    ["ConnectorCharge", ConnectorCharge],
    ["SyringePress", SyringePress],
    ["CylinderSqueeze", CylinderSqueeze],
    ["HandCross", HandCross],
    ["ToothVsSyringe", ToothVsSyringe],
    ["ShieldCheck", ShieldCheck],
    ["GoldCapsDrop", GoldCapsDrop],
    ["VialSqueeze", VialSqueeze],
    ["VialBandsFit", VialBandsFit],
    ["TwinVialsClink", TwinVialsClink],
    ["TealPour", TealPour],
    ["NeonChip", NeonChip],
    ["ScissorsSnip", ScissorsSnip, SNIP_DURATION],
  ].map(([id, component, duration = ICON_DURATION]) => ({
    id,
    component,
    formats: ["square"],
    duration,
    folder: "Icons",
  })),
];

/** Projects grouped by folder, in first-seen order. */
export const projectsByFolder = () => {
  const groups = new Map();
  for (const project of PROJECTS) {
    const folder = project.folder ?? "Projects";
    if (!groups.has(folder)) groups.set(folder, []);
    groups.get(folder).push(project);
  }
  return [...groups.entries()];
};
