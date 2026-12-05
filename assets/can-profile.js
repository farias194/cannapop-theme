/**
 * CAN_PROFILE — lathe silhouette of the Cannapop can.
 *
 * Each entry is [t, radius] where:
 *   t      = 0 at the lid and 1 at the base
 *   radius = fraction of the widest can radius
 *
 * The renderer resamples this silhouette at 96 angular segments.
 * To use a different can, replace this JSON-shaped array and update
 * the matching texture/can-fallback assets. See docs/can-profile.md.
 */
export const CAN_PROFILE = [
  [0.000, 0.344], [0.004, 0.368], [0.010, 0.383], [0.020, 0.390], [0.038, 0.392],
  [0.055, 0.390], [0.070, 0.389], [0.085, 0.398], [0.100, 0.412], [0.115, 0.428],
  [0.132, 0.447], [0.150, 0.466], [0.166, 0.481], [0.182, 0.492], [0.198, 0.498],
  [0.215, 0.500], [0.400, 0.500], [0.700, 0.500], [0.895, 0.500], [0.910, 0.497],
  [0.925, 0.488], [0.940, 0.472], [0.953, 0.452], [0.965, 0.428], [0.977, 0.400],
  [0.988, 0.376], [1.000, 0.360]
];
