export type PixelIconName =
  | 'tank'
  | 'map'
  | 'gear'
  | 'firepower'
  | 'armor'
  | 'mobility'
  | 'reload'
  | 'squad'
  | 'domination'
  | 'tdm'
  | 'ctf'
  | 'blitz'
  | 'spring'
  | 'summer'
  | 'autumn'
  | 'winter'
  | 'clear'
  | 'rain'
  | 'snow'
  | 'fog'
  | 'sandstorm'
  | 'dynamic'
  | 'sound_on'
  | 'sound_off'
  | 'music'
  | 'engine'
  | 'touch'
  | 'controls'
  | 'play'
  | 'retreat'
  | 'smoke'
  | 'artillery'
  | 'crosshair'
  | 'career'
  | 'trophy'
  | 'skin'
  | 'save'
  | 'export'
  | 'import'
  | 'lock'
  | 'check'
  | 'edit'
  | 'clock'
  | 'star'
  | 'back'
  | 'radio'
  | 'night'
  | 'info'
  | 'git';

const ICON_PATHS: Record<PixelIconName, string> = {
  // Tank silhouette (top-side pixel tank)
  tank: `
    <rect x="6" y="3" width="4" height="2" fill="currentColor"/>
    <rect x="10" y="4" width="5" height="2" fill="currentColor"/>
    <rect x="4" y="5" width="7" height="3" fill="currentColor"/>
    <rect x="2" y="8" width="12" height="3" fill="currentColor"/>
    <rect x="1" y="11" width="14" height="2" fill="currentColor"/>
    <rect x="3" y="13" width="2" height="1" fill="currentColor"/>
    <rect x="7" y="13" width="2" height="1" fill="currentColor"/>
    <rect x="11" y="13" width="2" height="1" fill="currentColor"/>
  `,
  // Tactical folded map
  map: `
    <rect x="1" y="3" width="4" height="10" fill="currentColor" opacity="0.85"/>
    <rect x="6" y="2" width="4" height="10" fill="currentColor"/>
    <rect x="11" y="4" width="4" height="10" fill="currentColor" opacity="0.85"/>
    <rect x="7" y="5" width="2" height="2" fill="#141816"/>
    <rect x="2" y="8" width="2" height="2" fill="#141816"/>
  `,
  // Pixel gear / settings
  gear: `
    <rect x="7" y="1" width="2" height="2" fill="currentColor"/>
    <rect x="7" y="13" width="2" height="2" fill="currentColor"/>
    <rect x="1" y="7" width="2" height="2" fill="currentColor"/>
    <rect x="13" y="7" width="2" height="2" fill="currentColor"/>
    <rect x="3" y="3" width="2" height="2" fill="currentColor"/>
    <rect x="11" y="3" width="2" height="2" fill="currentColor"/>
    <rect x="3" y="11" width="2" height="2" fill="currentColor"/>
    <rect x="11" y="11" width="2" height="2" fill="currentColor"/>
    <rect x="4" y="4" width="8" height="8" fill="currentColor"/>
    <rect x="6" y="6" width="4" height="4" fill="#141816"/>
  `,
  // Firepower (AP shell / muzzle blast)
  firepower: `
    <rect x="7" y="1" width="2" height="2" fill="currentColor"/>
    <rect x="6" y="3" width="4" height="3" fill="currentColor"/>
    <rect x="5" y="6" width="6" height="6" fill="currentColor"/>
    <rect x="4" y="12" width="8" height="2" fill="currentColor"/>
    <rect x="7" y="7" width="2" height="4" fill="#141816"/>
  `,
  // Armor (pixel shield)
  armor: `
    <rect x="3" y="2" width="10" height="2" fill="currentColor"/>
    <rect x="2" y="4" width="12" height="5" fill="currentColor"/>
    <rect x="3" y="9" width="10" height="2" fill="currentColor"/>
    <rect x="5" y="11" width="6" height="2" fill="currentColor"/>
    <rect x="7" y="13" width="2" height="2" fill="currentColor"/>
    <rect x="7" y="4" width="2" height="7" fill="#141816"/>
    <rect x="5" y="6" width="6" height="2" fill="#141816"/>
  `,
  // Mobility (double fast chevrons)
  mobility: `
    <rect x="2" y="3" width="2" height="2" fill="currentColor"/>
    <rect x="4" y="5" width="2" height="2" fill="currentColor"/>
    <rect x="6" y="7" width="2" height="2" fill="currentColor"/>
    <rect x="4" y="9" width="2" height="2" fill="currentColor"/>
    <rect x="2" y="11" width="2" height="2" fill="currentColor"/>
    <rect x="8" y="3" width="2" height="2" fill="currentColor"/>
    <rect x="10" y="5" width="2" height="2" fill="currentColor"/>
    <rect x="12" y="7" width="2" height="2" fill="currentColor"/>
    <rect x="10" y="9" width="2" height="2" fill="currentColor"/>
    <rect x="8" y="11" width="2" height="2" fill="currentColor"/>
  `,
  // Reload (pixel cycle arrows)
  reload: `
    <rect x="4" y="2" width="7" height="2" fill="currentColor"/>
    <rect x="10" y="1" width="2" height="4" fill="currentColor"/>
    <rect x="12" y="4" width="2" height="4" fill="currentColor"/>
    <rect x="2" y="8" width="2" height="4" fill="currentColor"/>
    <rect x="5" y="12" width="7" height="2" fill="currentColor"/>
    <rect x="4" y="11" width="2" height="4" fill="currentColor"/>
    <rect x="2" y="4" width="2" height="2" fill="currentColor"/>
    <rect x="12" y="10" width="2" height="2" fill="currentColor"/>
  `,
  // Squad formation
  squad: `
    <rect x="6" y="2" width="4" height="3" fill="currentColor"/>
    <rect x="5" y="6" width="6" height="3" fill="currentColor"/>
    <rect x="1" y="7" width="3" height="3" fill="currentColor" opacity="0.8"/>
    <rect x="1" y="11" width="4" height="3" fill="currentColor" opacity="0.8"/>
    <rect x="12" y="7" width="3" height="3" fill="currentColor" opacity="0.8"/>
    <rect x="11" y="11" width="4" height="3" fill="currentColor" opacity="0.8"/>
    <rect x="5" y="10" width="6" height="4" fill="currentColor"/>
  `,
  // Domination (control zone diamond + beacon)
  domination: `
    <rect x="7" y="1" width="2" height="2" fill="currentColor"/>
    <rect x="5" y="3" width="6" height="2" fill="currentColor"/>
    <rect x="3" y="5" width="10" height="2" fill="currentColor"/>
    <rect x="1" y="7" width="14" height="2" fill="currentColor"/>
    <rect x="3" y="9" width="10" height="2" fill="currentColor"/>
    <rect x="5" y="11" width="6" height="2" fill="currentColor"/>
    <rect x="7" y="13" width="2" height="2" fill="currentColor"/>
    <rect x="6" y="6" width="4" height="4" fill="#141816"/>
    <rect x="7" y="7" width="2" height="2" fill="currentColor"/>
  `,
  // TDM (tactical crosshair)
  tdm: `
    <rect x="7" y="1" width="2" height="3" fill="currentColor"/>
    <rect x="7" y="12" width="2" height="3" fill="currentColor"/>
    <rect x="1" y="7" width="3" height="2" fill="currentColor"/>
    <rect x="12" y="7" width="3" height="2" fill="currentColor"/>
    <rect x="4" y="4" width="8" height="2" fill="currentColor"/>
    <rect x="4" y="10" width="8" height="2" fill="currentColor"/>
    <rect x="4" y="6" width="2" height="4" fill="currentColor"/>
    <rect x="10" y="6" width="2" height="4" fill="currentColor"/>
    <rect x="7" y="7" width="2" height="2" fill="currentColor"/>
  `,
  // CTF (battle flag)
  ctf: `
    <rect x="3" y="2" width="2" height="12" fill="currentColor"/>
    <rect x="2" y="13" width="5" height="2" fill="currentColor"/>
    <rect x="5" y="2" width="8" height="2" fill="currentColor"/>
    <rect x="5" y="4" width="6" height="2" fill="currentColor"/>
    <rect x="5" y="6" width="8" height="2" fill="currentColor"/>
  `,
  // Blitz (lightning bolt)
  blitz: `
    <rect x="8" y="1" width="4" height="2" fill="currentColor"/>
    <rect x="6" y="3" width="4" height="2" fill="currentColor"/>
    <rect x="4" y="5" width="4" height="2" fill="currentColor"/>
    <rect x="4" y="7" width="8" height="2" fill="currentColor"/>
    <rect x="8" y="9" width="4" height="2" fill="currentColor"/>
    <rect x="6" y="11" width="4" height="2" fill="currentColor"/>
    <rect x="4" y="13" width="4" height="2" fill="currentColor"/>
  `,
  // Spring (sprout / leaf)
  spring: `
    <rect x="7" y="8" width="2" height="6" fill="currentColor"/>
    <rect x="3" y="4" width="4" height="3" fill="currentColor"/>
    <rect x="5" y="6" width="2" height="2" fill="currentColor"/>
    <rect x="9" y="3" width="4" height="3" fill="currentColor"/>
    <rect x="9" y="6" width="2" height="2" fill="currentColor"/>
    <rect x="5" y="13" width="6" height="2" fill="currentColor"/>
  `,
  // Summer (pixel sun)
  summer: `
    <rect x="7" y="1" width="2" height="2" fill="currentColor"/>
    <rect x="7" y="13" width="2" height="2" fill="currentColor"/>
    <rect x="1" y="7" width="2" height="2" fill="currentColor"/>
    <rect x="13" y="7" width="2" height="2" fill="currentColor"/>
    <rect x="3" y="3" width="2" height="2" fill="currentColor"/>
    <rect x="11" y="3" width="2" height="2" fill="currentColor"/>
    <rect x="3" y="11" width="2" height="2" fill="currentColor"/>
    <rect x="11" y="11" width="2" height="2" fill="currentColor"/>
    <rect x="5" y="5" width="6" height="6" fill="currentColor"/>
  `,
  // Autumn (maple/falling leaf)
  autumn: `
    <rect x="7" y="2" width="2" height="2" fill="currentColor"/>
    <rect x="5" y="4" width="6" height="2" fill="currentColor"/>
    <rect x="3" y="6" width="10" height="3" fill="currentColor"/>
    <rect x="5" y="9" width="6" height="2" fill="currentColor"/>
    <rect x="7" y="11" width="2" height="4" fill="currentColor"/>
  `,
  // Winter (pixel snowflake)
  winter: `
    <rect x="7" y="1" width="2" height="14" fill="currentColor"/>
    <rect x="1" y="7" width="14" height="2" fill="currentColor"/>
    <rect x="3" y="3" width="2" height="2" fill="currentColor"/>
    <rect x="11" y="3" width="2" height="2" fill="currentColor"/>
    <rect x="3" y="11" width="2" height="2" fill="currentColor"/>
    <rect x="11" y="11" width="2" height="2" fill="currentColor"/>
    <rect x="5" y="5" width="6" height="6" fill="currentColor"/>
    <rect x="7" y="7" width="2" height="2" fill="#141816"/>
  `,
  // Clear weather (sun)
  clear: `
    <rect x="7" y="1" width="2" height="2" fill="currentColor"/>
    <rect x="7" y="13" width="2" height="2" fill="currentColor"/>
    <rect x="1" y="7" width="2" height="2" fill="currentColor"/>
    <rect x="13" y="7" width="2" height="2" fill="currentColor"/>
    <rect x="5" y="5" width="6" height="6" fill="currentColor"/>
  `,
  // Rain (cloud + drops)
  rain: `
    <rect x="5" y="2" width="6" height="2" fill="currentColor"/>
    <rect x="3" y="4" width="10" height="4" fill="currentColor"/>
    <rect x="4" y="10" width="2" height="3" fill="currentColor"/>
    <rect x="8" y="11" width="2" height="3" fill="currentColor"/>
    <rect x="11" y="10" width="2" height="3" fill="currentColor"/>
  `,
  // Snow (cloud + flakes)
  snow: `
    <rect x="5" y="2" width="6" height="2" fill="currentColor"/>
    <rect x="3" y="4" width="10" height="4" fill="currentColor"/>
    <rect x="3" y="10" width="2" height="2" fill="currentColor"/>
    <rect x="7" y="12" width="2" height="2" fill="currentColor"/>
    <rect x="11" y="10" width="2" height="2" fill="currentColor"/>
    <rect x="7" y="9" width="2" height="2" fill="currentColor"/>
  `,
  // Fog (horizontal mist bands)
  fog: `
    <rect x="2" y="3" width="10" height="2" fill="currentColor"/>
    <rect x="4" y="7" width="10" height="2" fill="currentColor"/>
    <rect x="2" y="11" width="9" height="2" fill="currentColor"/>
  `,
  // Sandstorm (wind streaks + dust pixels)
  sandstorm: `
    <rect x="2" y="3" width="9" height="2" fill="currentColor"/>
    <rect x="12" y="2" width="2" height="2" fill="currentColor"/>
    <rect x="4" y="7" width="10" height="2" fill="currentColor"/>
    <rect x="1" y="7" width="2" height="2" fill="currentColor"/>
    <rect x="2" y="11" width="8" height="2" fill="currentColor"/>
    <rect x="11" y="12" width="2" height="2" fill="currentColor"/>
  `,
  // Dynamic weather (cycle / storm)
  dynamic: `
    <rect x="4" y="2" width="6" height="2" fill="currentColor"/>
    <rect x="2" y="4" width="2" height="4" fill="currentColor"/>
    <rect x="10" y="3" width="2" height="2" fill="currentColor"/>
    <rect x="12" y="5" width="2" height="5" fill="currentColor"/>
    <rect x="6" y="12" width="6" height="2" fill="currentColor"/>
    <rect x="4" y="11" width="2" height="2" fill="currentColor"/>
    <rect x="7" y="6" width="2" height="4" fill="currentColor"/>
    <rect x="6" y="7" width="4" height="2" fill="currentColor"/>
  `,
  // Sound On
  sound_on: `
    <rect x="2" y="6" width="3" height="4" fill="currentColor"/>
    <rect x="5" y="4" width="2" height="8" fill="currentColor"/>
    <rect x="7" y="2" width="2" height="12" fill="currentColor"/>
    <rect x="11" y="5" width="2" height="6" fill="currentColor"/>
    <rect x="13" y="3" width="2" height="10" fill="currentColor"/>
  `,
  // Sound Off
  sound_off: `
    <rect x="2" y="6" width="3" height="4" fill="currentColor"/>
    <rect x="5" y="4" width="2" height="8" fill="currentColor"/>
    <rect x="7" y="2" width="2" height="12" fill="currentColor"/>
    <rect x="11" y="5" width="2" height="2" fill="#f0544f"/>
    <rect x="13" y="9" width="2" height="2" fill="#f0544f"/>
    <rect x="13" y="5" width="2" height="2" fill="#f0544f"/>
    <rect x="11" y="9" width="2" height="2" fill="#f0544f"/>
    <rect x="12" y="7" width="2" height="2" fill="#f0544f"/>
  `,
  // Music note
  music: `
    <rect x="6" y="2" width="8" height="2" fill="currentColor"/>
    <rect x="6" y="4" width="2" height="8" fill="currentColor"/>
    <rect x="12" y="4" width="2" height="7" fill="currentColor"/>
    <rect x="3" y="10" width="5" height="4" fill="currentColor"/>
    <rect x="9" y="9" width="5" height="4" fill="currentColor"/>
  `,
  // Engine piston/block
  engine: `
    <rect x="5" y="2" width="6" height="2" fill="currentColor"/>
    <rect x="3" y="4" width="10" height="8" fill="currentColor"/>
    <rect x="1" y="6" width="2" height="4" fill="currentColor"/>
    <rect x="13" y="6" width="2" height="4" fill="currentColor"/>
    <rect x="5" y="6" width="2" height="4" fill="#141816"/>
    <rect x="9" y="6" width="2" height="4" fill="#141816"/>
    <rect x="4" y="12" width="8" height="2" fill="currentColor"/>
  `,
  // Touch / Dual stick
  touch: `
    <rect x="2" y="4" width="12" height="8" fill="currentColor"/>
    <rect x="4" y="6" width="8" height="4" fill="#141816"/>
    <rect x="5" y="7" width="2" height="2" fill="currentColor"/>
    <rect x="9" y="7" width="2" height="2" fill="currentColor"/>
    <rect x="6" y="2" width="4" height="2" fill="currentColor"/>
  `,
  // Controls / Keycap
  controls: `
    <rect x="6" y="2" width="4" height="4" fill="currentColor"/>
    <rect x="1" y="8" width="4" height="4" fill="currentColor"/>
    <rect x="6" y="8" width="4" height="4" fill="currentColor"/>
    <rect x="11" y="8" width="4" height="4" fill="currentColor"/>
  `,
  // Play / Launch arrow
  play: `
    <rect x="4" y="2" width="2" height="12" fill="currentColor"/>
    <rect x="6" y="3" width="2" height="10" fill="currentColor"/>
    <rect x="8" y="4" width="2" height="8" fill="currentColor"/>
    <rect x="10" y="6" width="2" height="4" fill="currentColor"/>
    <rect x="12" y="7" width="2" height="2" fill="currentColor"/>
  `,
  // Retreat / Back door arrow
  retreat: `
    <rect x="2" y="7" width="8" height="2" fill="currentColor"/>
    <rect x="4" y="5" width="2" height="2" fill="currentColor"/>
    <rect x="4" y="9" width="2" height="2" fill="currentColor"/>
    <rect x="10" y="2" width="4" height="2" fill="currentColor"/>
    <rect x="12" y="4" width="2" height="8" fill="currentColor"/>
    <rect x="10" y="12" width="4" height="2" fill="currentColor"/>
  `,
  // Smoke cloud
  smoke: `
    <rect x="5" y="3" width="6" height="3" fill="currentColor"/>
    <rect x="3" y="5" width="10" height="5" fill="currentColor"/>
    <rect x="2" y="8" width="12" height="4" fill="currentColor"/>
    <rect x="5" y="12" width="6" height="2" fill="currentColor"/>
  `,
  // Artillery barrage
  artillery: `
    <rect x="7" y="1" width="2" height="4" fill="currentColor"/>
    <rect x="5" y="5" width="6" height="3" fill="currentColor"/>
    <rect x="3" y="9" width="2" height="2" fill="currentColor"/>
    <rect x="11" y="9" width="2" height="2" fill="currentColor"/>
    <rect x="5" y="11" width="6" height="2" fill="currentColor"/>
    <rect x="2" y="13" width="12" height="2" fill="currentColor"/>
  `,
  // Crosshair (pixelated for fire button)
  crosshair: `
    <rect x="7" y="1" width="2" height="4" fill="currentColor"/>
    <rect x="7" y="11" width="2" height="4" fill="currentColor"/>
    <rect x="1" y="7" width="4" height="2" fill="currentColor"/>
    <rect x="11" y="7" width="4" height="2" fill="currentColor"/>
    <rect x="4" y="3" width="8" height="2" fill="currentColor"/>
    <rect x="4" y="11" width="8" height="2" fill="currentColor"/>
    <rect x="3" y="4" width="2" height="8" fill="currentColor"/>
    <rect x="11" y="4" width="2" height="8" fill="currentColor"/>
    <rect x="7" y="7" width="2" height="2" fill="currentColor"/>
  `,
  // Career dog-tag / commander chevron medal
  career: `
    <rect x="5" y="1" width="6" height="2" fill="currentColor"/>
    <rect x="3" y="3" width="10" height="8" fill="currentColor"/>
    <rect x="5" y="11" width="6" height="2" fill="currentColor"/>
    <rect x="7" y="13" width="2" height="2" fill="currentColor"/>
    <rect x="6" y="5" width="4" height="4" fill="#141816"/>
    <rect x="7" y="6" width="2" height="2" fill="currentColor"/>
  `,
  // Trophy / MVP crown
  trophy: `
    <rect x="4" y="2" width="8" height="6" fill="currentColor"/>
    <rect x="2" y="3" width="2" height="4" fill="currentColor"/>
    <rect x="12" y="3" width="2" height="4" fill="currentColor"/>
    <rect x="6" y="8" width="4" height="3" fill="currentColor"/>
    <rect x="4" y="11" width="8" height="2" fill="currentColor"/>
    <rect x="3" y="13" width="10" height="2" fill="currentColor"/>
    <rect x="7" y="4" width="2" height="2" fill="#141816"/>
  `,
  // Skin / Paint brush & camo swatch
  skin: `
    <rect x="2" y="2" width="5" height="5" fill="currentColor"/>
    <rect x="9" y="2" width="5" height="5" fill="currentColor" opacity="0.7"/>
    <rect x="2" y="9" width="5" height="5" fill="currentColor" opacity="0.7"/>
    <rect x="9" y="9" width="5" height="5" fill="currentColor"/>
    <rect x="6" y="6" width="4" height="4" fill="#141816"/>
    <rect x="7" y="7" width="2" height="2" fill="currentColor"/>
  `,
  // Save / Floppy disk
  save: `
    <rect x="2" y="2" width="10" height="2" fill="currentColor"/>
    <rect x="2" y="4" width="12" height="10" fill="currentColor"/>
    <rect x="5" y="3" width="5" height="4" fill="#141816"/>
    <rect x="8" y="4" width="1" height="2" fill="currentColor"/>
    <rect x="4" y="9" width="8" height="4" fill="#141816"/>
    <rect x="5" y="10" width="6" height="1" fill="currentColor"/>
  `,
  // Export (arrow up-out of tray)
  export: `
    <rect x="7" y="2" width="2" height="8" fill="currentColor"/>
    <rect x="5" y="4" width="2" height="2" fill="currentColor"/>
    <rect x="9" y="4" width="2" height="2" fill="currentColor"/>
    <rect x="2" y="10" width="2" height="4" fill="currentColor"/>
    <rect x="12" y="10" width="2" height="4" fill="currentColor"/>
    <rect x="2" y="12" width="12" height="2" fill="currentColor"/>
  `,
  // Import (arrow down-into tray)
  import: `
    <rect x="7" y="2" width="2" height="8" fill="currentColor"/>
    <rect x="5" y="7" width="2" height="2" fill="currentColor"/>
    <rect x="9" y="7" width="2" height="2" fill="currentColor"/>
    <rect x="2" y="10" width="2" height="4" fill="currentColor"/>
    <rect x="12" y="10" width="2" height="4" fill="currentColor"/>
    <rect x="2" y="12" width="12" height="2" fill="currentColor"/>
  `,
  // Lock (padlock)
  lock: `
    <rect x="5" y="2" width="6" height="2" fill="currentColor"/>
    <rect x="4" y="4" width="2" height="3" fill="currentColor"/>
    <rect x="10" y="4" width="2" height="3" fill="currentColor"/>
    <rect x="3" y="7" width="10" height="7" fill="currentColor"/>
    <rect x="7" y="9" width="2" height="3" fill="#141816"/>
  `,
  // Checkmark
  check: `
    <rect x="2" y="8" width="2" height="2" fill="currentColor"/>
    <rect x="4" y="10" width="2" height="2" fill="currentColor"/>
    <rect x="6" y="8" width="2" height="2" fill="currentColor"/>
    <rect x="8" y="6" width="2" height="2" fill="currentColor"/>
    <rect x="10" y="4" width="2" height="2" fill="currentColor"/>
    <rect x="12" y="2" width="2" height="2" fill="currentColor"/>
  `,
  // Edit pencil
  edit: `
    <rect x="10" y="2" width="4" height="4" fill="currentColor"/>
    <rect x="8" y="4" width="4" height="4" fill="currentColor"/>
    <rect x="6" y="6" width="4" height="4" fill="currentColor"/>
    <rect x="4" y="8" width="4" height="4" fill="currentColor"/>
    <rect x="2" y="10" width="4" height="4" fill="currentColor"/>
    <rect x="2" y="12" width="2" height="2" fill="#141816"/>
  `,
  // Clock / play time
  clock: `
    <rect x="5" y="1" width="6" height="2" fill="currentColor"/>
    <rect x="5" y="13" width="6" height="2" fill="currentColor"/>
    <rect x="1" y="5" width="2" height="6" fill="currentColor"/>
    <rect x="13" y="5" width="2" height="6" fill="currentColor"/>
    <rect x="3" y="3" width="2" height="2" fill="currentColor"/>
    <rect x="11" y="3" width="2" height="2" fill="currentColor"/>
    <rect x="3" y="11" width="2" height="2" fill="currentColor"/>
    <rect x="11" y="11" width="2" height="2" fill="currentColor"/>
    <rect x="7" y="4" width="2" height="5" fill="currentColor"/>
    <rect x="9" y="7" width="3" height="2" fill="currentColor"/>
  `,
  // Star / rating
  star: `
    <rect x="7" y="1" width="2" height="4" fill="currentColor"/>
    <rect x="5" y="5" width="6" height="2" fill="currentColor"/>
    <rect x="1" y="6" width="14" height="2" fill="currentColor"/>
    <rect x="3" y="8" width="10" height="2" fill="currentColor"/>
    <rect x="4" y="10" width="3" height="2" fill="currentColor"/>
    <rect x="9" y="10" width="3" height="2" fill="currentColor"/>
    <rect x="3" y="12" width="2" height="2" fill="currentColor"/>
    <rect x="11" y="12" width="2" height="2" fill="currentColor"/>
  `,
  // Back / return left arrow
  back: `
    <rect x="6" y="3" width="2" height="2" fill="currentColor"/>
    <rect x="4" y="5" width="2" height="2" fill="currentColor"/>
    <rect x="2" y="7" width="12" height="2" fill="currentColor"/>
    <rect x="4" y="9" width="2" height="2" fill="currentColor"/>
    <rect x="6" y="11" width="2" height="2" fill="currentColor"/>
  `,
  // Tactical military radio transceiver with signal waves
  radio: `
    <rect x="4" y="1" width="2" height="5" fill="currentColor"/>
    <rect x="3" y="6" width="8" height="9" fill="currentColor"/>
    <rect x="5" y="8" width="4" height="2" fill="#141816"/>
    <rect x="5" y="11" width="4" height="1" fill="#141816"/>
    <rect x="5" y="13" width="4" height="1" fill="#141816"/>
    <rect x="12" y="4" width="2" height="2" fill="currentColor"/>
    <rect x="14" y="2" width="1" height="6" fill="currentColor" opacity="0.8"/>
    <rect x="12" y="8" width="2" height="2" fill="currentColor" opacity="0.7"/>
  `,
  // Night combat crescent moon + tactical stars
  night: `
    <rect x="6" y="2" width="4" height="2" fill="currentColor"/>
    <rect x="4" y="4" width="3" height="2" fill="currentColor"/>
    <rect x="3" y="6" width="3" height="4" fill="currentColor"/>
    <rect x="4" y="10" width="3" height="2" fill="currentColor"/>
    <rect x="6" y="12" width="5" height="2" fill="currentColor"/>
    <rect x="11" y="10" width="2" height="2" fill="currentColor"/>
    <rect x="12" y="3" width="2" height="2" fill="currentColor" opacity="0.9"/>
    <rect x="10" y="6" width="1" height="1" fill="currentColor" opacity="0.75"/>
  `,
  // Info badge (pixel 'i' inside beveled military plaque)
  info: `
    <rect x="3" y="2" width="10" height="2" fill="currentColor"/>
    <rect x="2" y="3" width="2" height="10" fill="currentColor"/>
    <rect x="12" y="3" width="2" height="10" fill="currentColor"/>
    <rect x="3" y="12" width="10" height="2" fill="currentColor"/>
    <rect x="7" y="5" width="2" height="2" fill="currentColor"/>
    <rect x="7" y="8" width="2" height="3" fill="currentColor"/>
  `,
  // Git repository branch nodes
  git: `
    <rect x="3" y="2" width="4" height="4" fill="currentColor"/>
    <rect x="4" y="3" width="2" height="2" fill="#141816"/>
    <rect x="4" y="6" width="2" height="5" fill="currentColor"/>
    <rect x="3" y="10" width="4" height="4" fill="currentColor"/>
    <rect x="4" y="11" width="2" height="2" fill="#141816"/>
    <rect x="10" y="4" width="4" height="4" fill="currentColor"/>
    <rect x="11" y="5" width="2" height="2" fill="#141816"/>
    <rect x="11" y="8" width="2" height="2" fill="currentColor"/>
    <rect x="6" y="9" width="6" height="2" fill="currentColor"/>
  `,
};

export function pixelIcon(name: PixelIconName, className = 'px-icon'): string {
  const body = ICON_PATHS[name] ?? ICON_PATHS.tank;
  return `<svg class="${className}" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true">${body}</svg>`;
}
