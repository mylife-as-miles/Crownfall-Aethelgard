export const EALDHOLT_PREVIEW_ASSETS = { panel: 'ealdholt-preview-panel', touch: 'ealdholt-inherited-touch', model: 'aethelgard-village-quest-preview' } as const;
export const EALDHOLT_PREVIEW_PANEL_PATH = 'ui/ealdholt-preview.uikitml';
export const EALDHOLT_TOUCH_PATH = 'ui/ealdholt-inherited-touch.uikitml';
export const EALDHOLT_PREVIEW_NAMES = { anchor: 'House Ealdholt Preview', panel: 'House Ealdholt Panel', touch: 'House Ealdholt Touch Tray', village: 'House Ealdholt Village', resident: 'House Ealdholt Standing Resident Inspection' } as const;
export const EALDHOLT_PREVIEW_VIEWS = ['intro', 'banner', 'village', 'confirm', 'people', 'household', 'activity', 'info', 'session-error', 'pause'] as const;
export const EALDHOLT_PREVIEW_ACTIONS = [
  'IntroContinue', 'IntroSkip', 'BannerContinue', 'BannerSkip', 'Customize', 'EditBanner', 'Resume',
  'Home', 'Play', 'Back', 'Pause', 'Exit', 'Recenter', 'Retry',
  'OrbitLeft', 'OrbitRight', 'TiltUp', 'TiltDown', 'ZoomIn', 'ZoomOut', 'ResetView',
  'ConfirmEntry', 'ConfirmBack', 'HouseholdClose', 'SessionRetry',
  'HouseholdPerson_0', 'HouseholdPerson_1', 'HouseholdPerson_2', 'HouseholdOption_0', 'HouseholdOption_1',
] as const;
export const EALDHOLT_PANEL = { width: 700, height: 660, scale: 0.15, distance: 1.5, minHit: 56 } as const;
export const EALDHOLT_TOUCH = { width: 560, height: 280, scale: .075, minHit: 56, readingNavigationTop: 0, readingBottom: 470 } as const;
/** The tray's context tools, in order: each opens its drawer; Walk grows the village to life size around the viewer. */
export const EALDHOLT_CONTEXT_TOOLS = ['TouchViews','TouchPeople','TouchCamera','TouchEagle','TouchWalk','TouchRebuild'] as const;
/** The tray's walk controls while walking (./village-walk.ts villageWalkTray). */
export const EALDHOLT_WALK_CONTROLS = ['TouchWalkLeave','TouchWalkTurnLeft','TouchWalkTurnRight','TouchWalkVignette','TouchWalkTurnMode'] as const;
/** Authored rectangles are also the CPU reach/fit contract; no hidden hit proxies. */
export const EALDHOLT_TOUCH_TARGETS = [
  ...['TouchHome','TouchPlay','TouchPause','TouchBack'].map((name,index)=>({name,x:8+index*136,y:216,width:128,height:56})),
  {name:'TouchIntroContinue',x:8,y:144,width:264,height:56},
  {name:'TouchIntroSkip',x:288,y:144,width:264,height:56},
  ...[0,1,2,3].map(index=>({name:'TouchPreset_'+index,x:8+(index%2)*280,y:8+Math.floor(index/2)*64,width:264,height:56})),
  {name:'TouchCustomize',x:8,y:144,width:264,height:56},
  {name:'TouchBannerContinue',x:288,y:144,width:264,height:56},
  {name:'TouchFieldPrevious',x:8,y:8,width:264,height:56},
  {name:'TouchFieldNext',x:288,y:8,width:264,height:56},
  {name:'TouchPartPrevious',x:8,y:72,width:264,height:56},
  {name:'TouchPartNext',x:288,y:72,width:264,height:56},
  {name:'TouchEditClose',x:8,y:144,width:264,height:56},
  // Six context tools across the tray: 84 cm-units each (still above the 56 minimum hit).
  ...EALDHOLT_CONTEXT_TOOLS.map((name,index)=>({name,x:8+index*92,y:144,width:84,height:56})),
  // Walking at life size: leave and turn, then the comfort choices (the Quest walk's vignette and turning).
  ...['TouchWalkLeave','TouchWalkTurnLeft','TouchWalkTurnRight'].map((name,index)=>({name,x:8+index*184,y:8,width:176,height:56})),
  ...['TouchWalkVignette','TouchWalkTurnMode'].map((name,index)=>({name,x:8+index*280,y:72,width:264,height:56})),
  // The seated eagle's-eye: each perch re-centres the tabletop high over that place (EALDHOLT_EAGLE_PERCHES).
  ...['village','temple-ruins','western-fort'].map((perch,index)=>({name:'TouchPerch_'+perch,x:8+index*184,y:8,width:176,height:56})),
  ...['riverside','land'].map((perch,index)=>({name:'TouchPerch_'+perch,x:8+index*280,y:72,width:264,height:56})),
  {name:'TouchRepairPrevious',x:8,y:72,width:128,height:56},
  {name:'TouchRepairNext',x:144,y:72,width:128,height:56},
  {name:'TouchRepairStart',x:280,y:72,width:272,height:56},
  ...['overview','well','lakeside'].map((view,index)=>({name:'TouchInspect_'+view,x:8+index*184,y:8,width:176,height:56})),
  ...['churchyard','riverside'].map((view,index)=>({name:'TouchInspect_'+view,x:8+index*280,y:72,width:264,height:56})),
  ...['TouchOrbitLeft','TouchOrbitRight','TouchResetView','TouchEditBanner'].map((name,index)=>({name,x:8+index*136,y:8,width:128,height:56})),
  ...['TouchTiltUp','TouchTiltDown','TouchZoomIn','TouchZoomOut'].map((name,index)=>({name,x:8+index*136,y:72,width:128,height:56})),
  ...[0,1,2].map(index=>({name:'TouchPerson_'+index,x:8+index*184,y:72,width:176,height:56})),
  {name:'TouchActivityOpen',x:8,y:144,width:544,height:56},
  {name:'TouchOption_0',x:8,y:72,width:544,height:64},
  {name:'TouchOption_1',x:8,y:144,width:544,height:64},
  {name:'TouchConfirmEntry',x:8,y:72,width:544,height:56},
  {name:'TouchConfirmBack',x:8,y:144,width:544,height:56},
  {name:'TouchFollowup',x:8,y:72,width:544,height:136},
  {name:'TouchActivityPrevious',x:8,y:8,width:176,height:56},
  {name:'TouchActivityDetail',x:192,y:8,width:176,height:56},
  {name:'TouchActivityNext',x:376,y:8,width:176,height:56},
  {name:'TouchResume',x:8,y:72,width:544,height:56},
  ...['TouchInfo','TouchRecenter','TouchExit'].map((name,index)=>({name,x:8+index*184,y:8,width:176,height:56})),
  {name:'TouchSessionRetry',x:8,y:72,width:544,height:56},
  {name:'TouchRetry',x:8,y:72,width:544,height:56},
] as const;
export const previewId = (id: string): string => `Ealdholt_${id}`;
/** The seated eagle's perches, in tray order; 'land' is the whole land from highest up. */
export const EALDHOLT_EAGLE_PERCHES = ['village', 'temple-ruins', 'western-fort', 'riverside', 'land'] as const;
export type EaldholtEaglePerch = typeof EALDHOLT_EAGLE_PERCHES[number];

export { ealdholtVisitMode } from '../../../../shared/legacy/aethelgard/visit-route';
