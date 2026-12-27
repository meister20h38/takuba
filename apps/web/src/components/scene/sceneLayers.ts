/**
 * Explicit vertical (Y) layering constants for the 3D tabletop scene.
 * Keeping every coplanar layer clearly separated prevents depth-buffer Z-fighting
 * when orbiting or zooming the camera.
 */
export const LAYER_Y = {
  /** Top face of the outer wooden desk slab */
  DESK_SLAB_TOP: 0.0,
  /** Playmat surface resting cleanly above the desk slab */
  BOARD_MAT: 0.02,
  /** Square grid helper lines cleanly above the playmat */
  GRID_LINES: 0.026,
  /** Translucent snap cell fill cleanly above grid lines */
  SNAP_PREVIEW_FILL: 0.03,
  /** Snap cell outline ring cleanly above fill */
  SNAP_PREVIEW_RING: 0.034,
  /** Resting surface (bottom face Y) for committed tiles and pieces */
  PIECE_SURFACE: 0.04,
  /** Floating offset above PIECE_SURFACE for resting ghost tiles */
  GHOST_FLOAT_OFFSET: 0.18,
  /** Lifting offset above PIECE_SURFACE while actively dragging a piece */
  DRAG_LIFT_OFFSET: 0.46,
} as const;
