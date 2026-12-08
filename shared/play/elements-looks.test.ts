/**
 * The element spells' looks (web/src/scene/vfx/elements/looks.ts): every spell has one, cast by whom the contract says,
 * and every control and every spell setting it makes stays inside its range, so nothing relies on being clamped.
 *
 * SPELLS below is the library's spells.json (Ultra Elements by Humpalumps, MIT; set up for games by Patch, MIT)
 * reduced to what this test reads: each module's forms, defaults, ranges and three named looks in order. SIZE, POWER
 * and SHARED are the library's tuning.js tables. If the vendored copy of spells.json is present, SPELLS is checked
 * against it.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { BOARD_SCALE, BOARD_TILE } from "./elements-runtime";
import {
  ELEMENT_SPELL_IDS, LOOKS, LOOK_METRES_PER_SQUARE, elementLook,
  type ElementControls, type ElementMoment, type ElementSpellId, type LookContext,
} from "../../web/src/scene/vfx/elements/looks";

type Module = { forms: string[]; defaults: Record<string, number | string>; ranges: Record<string, unknown[]>; looks: Record<string, number | string>[] };
const SPELLS: Record<string, Module> = JSON.parse(`{"lightning":{"forms":["Thunderstrike","Chain Arc"],"defaults":{"intensity":1,"branches":8,"jag":0.085,"restrikes":3,"sparks":1,"crawl":1,"cloud":1,"damp":1,"core":"#d6e6ff","glow":"#5b78ff"},"ranges":{"intensity":[0.1,3],"branches":[0,8],"jag":[0.02,0.3],"restrikes":[1,5],"sparks":[0,3],"crawl":[0,3],"cloud":[0,2],"damp":[0,2]},"looks":[{"core":"#ffd0d0","glow":"#ff2a3c"},{"core":"#efd8ff","glow":"#8a3dff"},{"core":"#ffffff","glow":"#b8c8ff","intensity":1.6}]},"ball-lightning":{"forms":["Ball Lightning"],"defaults":{"size":1,"speed":3.6,"wander":1,"intensity":1,"arcs":1,"reach":5.5,"instability":1,"blast":1,"bolts":12,"sparks":1,"core":"#eef3ff","glow":"#5b78ff","plasma":"#a48dff"},"ranges":{"size":[0.4,2.5],"speed":[1,12],"wander":[0,3],"intensity":[0.1,3],"arcs":[0,3],"reach":[1,9],"instability":[0,2],"blast":[0.3,2.5],"bolts":[0,14],"sparks":[0,3]},"looks":[{"core":"#e8fffb","glow":"#1fd6c8","plasma":"#7fffe6","wander":1.4},{"core":"#fff2dc","glow":"#ff7a1f","plasma":"#ffc35a","speed":2.6,"instability":1.4},{"core":"#f5e8ff","glow":"#8a3dff","plasma":"#ff6bf0","arcs":1.8,"blast":1.4,"intensity":1.3}]},"thunderstorm":{"forms":["Thunderstorm"],"defaults":{"radius":9,"duration":8,"height":9.5,"strikes":1,"intensity":1,"branches":7,"jag":0.12,"spin":1,"rain":1,"sheets":1,"wind":1,"angle":195,"gust":1,"darkness":1,"wetness":1,"core":"#dfe9ff","glow":"#6f80ff","cloud":"#8b8e92"},"ranges":{"radius":[5,16],"duration":[3,16],"height":[7.5,14],"strikes":[0.2,2.5],"intensity":[0.2,2.5],"branches":[0,8],"jag":[0.04,0.25],"spin":[0,3],"rain":[0,2],"sheets":[0,2.5],"wind":[0,2.5],"angle":[0,360],"gust":[0,2],"darkness":[0,1.5],"wetness":[0,2]},"looks":[{"radius":13,"spin":1.9,"strikes":0.85,"height":10.5,"rain":0.7,"sheets":1.5,"cloud":"#6f7f8c"},{"rain":1.9,"sheets":1.7,"strikes":0.55,"wind":1.5,"wetness":1.6,"cloud":"#8a919c"},{"rain":0.08,"sheets":0.3,"strikes":1.9,"wetness":0.1,"gust":1.5,"cloud":"#8a7a6c","glow":"#a07dff","core":"#efe6ff"}]},"fire":{"forms":["Fireball","Inferno"],"defaults":{"size":1,"speed":18,"temperature":1900,"intensity":1,"soot":1,"embers":1,"smoke":1,"haze":1,"scorch":1,"height":1,"tint":"#ffffff"},"ranges":{"size":[0.3,3],"speed":[4,40],"temperature":[900,6500],"intensity":[0,3],"soot":[0,3],"embers":[0,3],"smoke":[0,3],"haze":[0,3],"scorch":[0,2],"height":[0.4,2]},"looks":[{"temperature":1500,"tint":"#ff6a4a","smoke":1.6,"soot":1.6,"intensity":1.2},{"temperature":6500,"tint":"#8fb8ff","smoke":0.3,"soot":0.15},{"temperature":2600,"tint":"#3cff9a","smoke":0.5,"soot":0.5}]},"phoenix":{"forms":["Phoenix"],"defaults":{"size":1,"speed":9,"arc":1,"swing":1,"flap":1,"temperature":1900,"intensity":1,"flames":1,"feathers":1,"embers":1,"tail":1,"smoke":1,"haze":1,"scorch":1,"tint":"#ffffff"},"ranges":{"size":[0.4,2],"speed":[4,20],"arc":[0.3,2],"swing":[-2,2],"flap":[0,2],"temperature":[900,6500],"intensity":[0,3],"flames":[0,3],"feathers":[0,3],"embers":[0,3],"tail":[0.3,2],"smoke":[0,3],"haze":[0,3],"scorch":[0,2]},"looks":[{"temperature":2600,"intensity":1.3,"tail":1.3,"smoke":0.4},{"temperature":6500,"tint":"#8fb8ff","smoke":0.3,"embers":1.4},{"size":0.7,"speed":13,"arc":0.6,"tail":0.7,"flap":1.4,"feathers":0.6,"temperature":1500,"tint":"#ff7a5a"}]},"ember-swarm":{"forms":["Ember Swarm"],"defaults":{"count":1,"size":1,"speed":1,"temperature":1500,"glow":1,"exposure":1,"arcane":0.2,"flock":1,"turbulence":1,"radius":1.05,"hold":2.4,"shed":0.3,"cling":0.1,"haze":1,"smoke":1,"scorch":1,"arcaneColor":"#ff2fb4","ash":"#2a2623"},"ranges":{"count":[0.1,1],"size":[0.5,2.5],"speed":[0.5,2],"temperature":[1000,3000],"glow":[0,4],"exposure":[0.2,3],"arcane":[0,1],"flock":[0,2],"turbulence":[0,3],"radius":[0.7,2],"hold":[1,6],"shed":[0,0.7],"cling":[0,0.4],"haze":[0,3],"smoke":[0,3],"scorch":[0,2]},"looks":[{"temperature":2200,"exposure":1.7,"size":0.8,"speed":1.35,"turbulence":0.7,"arcane":0.15,"smoke":0.5},{"temperature":1250,"count":0.45,"exposure":0.7,"speed":0.65,"size":1.2,"glow":1.8,"haze":0.2,"smoke":0.2,"scorch":0.3,"arcane":0},{"temperature":2300,"arcane":1,"glow":1.2,"hold":4,"radius":1.3,"shed":0.45,"arcaneColor":"#e01fff"}]},"water":{"forms":["Tidal Lance","Geyser"],"defaults":{"size":1,"speed":32,"whip":1,"height":4.5,"droplets":1,"mist":1,"splash":1,"wetness":1,"clarity":1,"tint":"#2fa8ff"},"ranges":{"size":[0.5,2],"speed":[12,60],"whip":[0,2],"height":[1.5,8],"droplets":[0,3],"mist":[0,3],"splash":[0.3,2],"wetness":[0,2],"clarity":[0.2,3]},"looks":[{"tint":"#1fe0c8","clarity":1.6},{"tint":"#1a4dff","clarity":0.45,"mist":1.4},{"tint":"#9a6bff","clarity":0.9}]},"tsunami":{"forms":["Tsunami"],"defaults":{"height":6,"width":13,"speed":1,"curl":1,"peel":1,"angle":-60,"foam":1,"spray":1,"mist":1,"wetness":1,"clarity":1,"tint":"#2fe4ff","foamColor":"#f2f6f7"},"ranges":{"height":[2,8],"width":[6,20],"speed":[0.5,1.8],"curl":[0.4,1.5],"peel":[0,2.5],"angle":[-90,90],"foam":[0,2],"spray":[0,3],"mist":[0,3],"wetness":[0,2],"clarity":[0.2,3]},"looks":[{"height":7.5,"width":17,"speed":0.85,"clarity":0.7,"spray":1.4,"mist":1.4},{"tint":"#1fe0c8","clarity":1.7,"foam":1.2,"height":4},{"tint":"#1a4dff","clarity":0.6,"foam":0.7,"mist":1.6,"foamColor":"#cfe0f0"}]},"ice":{"forms":["Glacial Spike","Ice Wall"],"defaults":{"size":1,"speed":24,"ior":1.31,"clarity":1,"frost":1,"interior":1,"glints":1,"mist":1,"motes":1,"shards":1,"nova":1,"spikes":8,"wallSpikes":11,"wallHeight":3,"wallWidth":7.5,"wallCurve":1,"tint":"#a8dcff","glow":"#5fd0ff"},"ranges":{"size":[0.4,2.5],"speed":[6,50],"ior":[1,2.4],"clarity":[0.2,4],"frost":[0,2],"interior":[0,3],"glints":[0,3],"mist":[0,3],"motes":[0,3],"shards":[0,3],"nova":[0.4,2],"spikes":[0,8],"wallSpikes":[3,15],"wallHeight":[1,4.5],"wallWidth":[3,12],"wallCurve":[-1,2]},"looks":[{"tint":"#3fa6ff","clarity":1.8,"glow":"#3f86ff","frost":0.7},{"tint":"#d2f2ff","clarity":0.6,"frost":1.8,"interior":1.8,"mist":1.7,"glow":"#bfefff"},{"tint":"#2f7d8f","clarity":3,"glints":2.2,"frost":0.4,"mist":0.6,"glow":"#6ff6ff"}]},"absolute-zero":{"forms":["Absolute Zero"],"defaults":{"radius":3.6,"drop":2.6,"hold":2.6,"desaturate":0.85,"negative":1,"haze":1,"lens":1,"frost":1,"cracks":1,"shards":1,"dust":1,"mist":1,"glints":1,"tint":"#a9d8ff","glow":"#62d4ff"},"ranges":{"radius":[2,6],"drop":[2,10],"hold":[1,5],"desaturate":[0,1],"negative":[0,1],"haze":[0,3],"lens":[0,3],"frost":[0,2],"cracks":[0,3],"shards":[0,3],"dust":[0,3],"mist":[0,3],"glints":[0,3]},"looks":[{"tint":"#6fb4ff","glow":"#3f86ff","desaturate":0.7,"haze":1.5},{"tint":"#e6f4ff","glow":"#bfefff","desaturate":1,"haze":2.4,"mist":2,"dust":2.2},{"tint":"#8ffff0","glow":"#2fffd8","cracks":2.2,"radius":4.6,"hold":3.2}]},"blizzard":{"forms":["Blizzard"],"defaults":{"radius":4,"duration":6,"strength":1,"wind":10,"angle":25,"snow":1,"visibility":1,"spindrift":1,"streaks":1,"hail":1,"refraction":1,"frost":1,"freeze":1,"air":"#dcecff","glow":"#86d2ff"},"ranges":{"radius":[2,6],"duration":[2,12],"strength":[0.2,2.5],"wind":[3,20],"angle":[-90,90],"snow":[0,3],"visibility":[0,3],"spindrift":[0,3],"streaks":[0,3],"hail":[0,3],"refraction":[0,3],"frost":[0,2],"freeze":[0,2]},"looks":[{"radius":5,"snow":1.8,"visibility":1.9,"spindrift":2,"streaks":0.8,"hail":0.4,"air":"#eef6ff"},{"strength":1.8,"wind":15,"streaks":1.6,"visibility":1.2,"spindrift":1.4,"air":"#c8e2ff","glow":"#4f9dff"},{"hail":2.6,"snow":0.7,"visibility":0.7,"spindrift":0.6,"strength":1.3,"air":"#d2e6f0","glow":"#9fd8e6"}]},"earth":{"forms":["Upheaval","Meteor"],"defaults":{"size":1,"height":2.4,"spikes":7,"stagger":0.03,"hold":3,"debris":1,"dust":1,"crack":1,"shake":1,"heat":0,"glow":0,"meteorSize":1,"arc":3.5,"meteorHeat":0.6,"rim":6,"rockColor":"#3b342d","dustColor":"#696159"},"ranges":{"size":[0.4,2],"height":[0.8,4.5],"spikes":[3,12],"stagger":[0,0.12],"hold":[0.5,8],"debris":[0,3],"dust":[0,3],"crack":[0,2],"shake":[0,2],"heat":[0,1],"glow":[0,2],"meteorSize":[0.5,2],"arc":[1,8],"meteorHeat":[0,1],"rim":[0,10]},"looks":[{"heat":0.85,"meteorHeat":1,"glow":1,"dustColor":"#4a3c35","rockColor":"#2e2622"},{"dustColor":"#b39573","rockColor":"#6b5643","dust":1.5,"crack":0.7},{"spikes":11,"height":3.4,"size":1.3,"stagger":0.045,"shake":1.4,"debris":1.4,"meteorSize":1.6,"rim":10}]},"fissure":{"forms":["Fissure"],"defaults":{"width":0.42,"depth":1.1,"reach":9,"overshoot":1.6,"hold":4.2,"temperature":1350,"intensity":1,"lips":5,"lipHeight":0.4,"unzip":0.2,"debris":1,"steam":1,"dust":1,"haze":1,"shake":1,"tint":"#ffffff"},"ranges":{"width":[0.15,1],"depth":[0.4,2.5],"reach":[3,16],"overshoot":[0,4],"hold":[1.5,9],"temperature":[900,2600],"intensity":[0,3],"lips":[0,8],"lipHeight":[0.2,1.8],"unzip":[0.02,0.8],"debris":[0,3],"steam":[0,3],"dust":[0,3],"haze":[0,3],"shake":[0,2]},"looks":[{"temperature":1100,"width":0.3,"depth":1.8,"steam":2,"intensity":1.3,"lipHeight":0.55},{"width":0.75,"reach":13,"lips":8,"lipHeight":1.25,"debris":1.7,"dust":1.5,"shake":1.6,"unzip":0.32,"hold":5.5},{"tint":"#8fb0ff","temperature":2400,"steam":2.4,"debris":0.7,"intensity":0.8}]},"lava-geyser":{"forms":["Lava Geyser"],"defaults":{"height":6,"width":0.4,"duration":4,"temperature":1400,"intensity":1,"surge":1,"bombs":1,"spatter":1,"plume":1,"haze":1,"rim":7,"rimHeight":0.55,"shake":1,"tint":"#ffffff"},"ranges":{"height":[2,12],"width":[0.12,0.8],"duration":[1.5,9],"temperature":[1000,2600],"intensity":[0,3],"surge":[0,3],"bombs":[0,3],"spatter":[0,3],"plume":[0,3],"haze":[0,3],"rim":[0,10],"rimHeight":[0.2,1.6],"shake":[0,2]},"looks":[{"height":9.5,"width":0.26,"surge":0.5,"bombs":0.6,"plume":0.8,"duration":5.5,"rimHeight":0.45},{"height":5,"width":0.36,"surge":2.4,"bombs":2.2,"plume":1.7,"spatter":0.7,"rimHeight":0.85,"rim":9},{"tint":"#7fa6ff","temperature":1750,"height":4.2,"plume":1.8,"bombs":0.4,"intensity":0.9}]},"wind":{"forms":["Cyclone","Wind Slash"],"defaults":{"strength":1,"size":1,"drift":3.5,"duration":3.5,"dust":1,"debris":1,"streaks":1,"refraction":1,"slashSpeed":24,"slashSize":1,"tilt":50,"scratch":1,"air":"#dff4ff","dustColor":"#7d6a55"},"ranges":{"strength":[0.2,2.5],"size":[0.4,2],"drift":[0,10],"duration":[1,8],"dust":[0,3],"debris":[0,3],"streaks":[0,3],"refraction":[0,3],"slashSpeed":[6,50],"slashSize":[0.4,2.5],"tilt":[0,90],"scratch":[0,2]},"looks":[{"size":0.7,"strength":1.3,"dust":1.8,"debris":0.6,"dustColor":"#b4875a","air":"#ffe9cf"},{"size":1.4,"strength":1.8,"streaks":2,"refraction":1.6,"debris":2.2,"slashSize":1.5,"scratch":1.6},{"air":"#8dffd6","dustColor":"#5f8f84","streaks":2.4,"dust":0.5,"refraction":1.4}]},"dust-devils":{"forms":["Dust Devils"],"defaults":{"size":1,"strength":1,"weave":1,"spread":1,"duration":4.4,"dust":1,"debris":1,"streaks":1,"grit":1,"refraction":1,"tracks":1,"sand":"#a28b6c","air":"#fff1dc"},"ranges":{"size":[0.5,1.8],"strength":[0.3,2.5],"weave":[0.2,2.5],"spread":[0.4,2],"duration":[1.5,9],"dust":[0,3],"debris":[0,3],"streaks":[0,3],"grit":[0,3],"refraction":[0,3],"tracks":[0,2]},"looks":[{"sand":"#a3532c","air":"#ffcfae","grit":0.4,"tracks":1.6,"dust":1.3},{"sand":"#4b4743","air":"#d9dce6","grit":0,"debris":0.4,"dust":1.4,"streaks":0.6},{"sand":"#7c6a4c","air":"#fff6e0","debris":2.8,"dust":0.55,"size":1.2,"weave":1.4}]},"void":{"forms":["Singularity","Rift"],"defaults":{"size":1,"speed":6,"gravity":1,"lensing":1,"disk":1,"temperature":4800,"beaming":0.35,"tendrils":1,"corruption":1,"collapse":1,"hold":2.6,"tint":"#ffffff","edge":"#9a4dff"},"ranges":{"size":[0.4,2],"speed":[2,16],"gravity":[0.3,3],"lensing":[0,3],"disk":[0,2],"temperature":[2500,20000],"beaming":[0,0.95],"tendrils":[0,3],"corruption":[0,3],"collapse":[0,3],"hold":[0.8,6]},"looks":[{"temperature":4600,"beaming":0.6,"tendrils":0.25,"lensing":1.6,"size":1.3,"tint":"#ffd6a8"},{"temperature":14000,"tint":"#9b62ff","edge":"#c070ff"},{"temperature":3400,"tint":"#ff7088","edge":"#ff2a60","corruption":2,"tendrils":1.8}]},"portal":{"forms":["Portal"],"defaults":{"size":1,"reach":1,"speed":16,"stream":1,"sparks":1,"clarity":1,"swirl":1,"ripple":1,"knockback":1,"corruption":1,"rim":"#9a4dff","core":"#efe4ff"},"ranges":{"size":[0.5,1.6],"reach":[0.6,1.8],"speed":[6,30],"stream":[0,3],"sparks":[0,3],"clarity":[0,1],"swirl":[0,3],"ripple":[0,3],"knockback":[0,3],"corruption":[0,3]},"looks":[{"rim":"#5a8cff","core":"#e4f0ff","ripple":2.2,"swirl":0.6,"sparks":0.4},{"rim":"#ff7a1a","core":"#fff0d8","sparks":2.2,"swirl":1.4,"corruption":0.3},{"rim":"#ff2a60","core":"#ffd6e0","clarity":0.55,"swirl":2,"corruption":2,"stream":1.6}]},"light":{"forms":["Judgment","Radiant Lance"],"defaults":{"intensity":1,"width":2,"sigil":1.5,"tilt":18,"rays":0.85,"scatter":0.35,"motes":1,"feathers":1,"glow":1,"storm":1,"dust":1,"molten":1,"lance":0.6,"core":"#fff4dc","color":"#ffb84a"},"ranges":{"intensity":[0,3],"width":[0.5,4],"sigil":[0.6,3],"tilt":[0,25],"rays":[0,1],"scatter":[0,0.9],"motes":[0,3],"feathers":[0,3],"glow":[0,3],"storm":[0,1],"dust":[0,3],"molten":[0,3],"lance":[0.2,1.5]},"looks":[{"core":"#fff0e8","color":"#ff8a5c","tilt":16,"rays":0.9},{"core":"#ffffff","color":"#bcd4ff","intensity":1.25,"feathers":2.2,"scatter":0.5},{"core":"#fff3c0","color":"#ff9a12","width":3.2,"intensity":1.5,"rays":1,"motes":1.8}]},"solar-flare":{"forms":["Solar Flare"],"defaults":{"size":1,"speed":8,"intensity":1,"pulse":1,"loops":1,"flare":1,"granules":8,"corona":1,"sparks":1,"glow":1,"haze":1,"core":"#ffd27a","color":"#ff560c"},"ranges":{"size":[0.5,2],"speed":[3,20],"intensity":[0,3],"pulse":[0,2],"loops":[0,3],"flare":[0.4,2],"granules":[2,14],"corona":[0,3],"sparks":[0,3],"glow":[0,3],"haze":[0,3]},"looks":[{"core":"#ffd2a0","color":"#ff3a12","size":0.8,"speed":6,"pulse":1.6,"granules":5},{"core":"#f0f5ff","color":"#4a86ff","size":1.35,"speed":7,"flare":1.25,"granules":11,"corona":1.4},{"core":"#ffffff","color":"#ffd090","size":0.65,"speed":12,"intensity":1.6,"pulse":2,"flare":0.8}]},"aurora-veil":{"forms":["Aurora Veil"],"defaults":{"curtains":3,"length":18,"height":8,"base":3.4,"fold":1,"rays":1,"speed":1,"duration":5.5,"intensity":1,"light":1,"precipitation":1,"veil":1,"color":"#19ff66","top":"#b23cff","fringe":"#ff3fa8"},"ranges":{"curtains":[1,4],"length":[8,26],"height":[4,14],"base":[2.5,8],"fold":[0,2.5],"rays":[0,2],"speed":[0.2,3],"duration":[2,12],"intensity":[0.1,3],"light":[0,3],"precipitation":[0,3],"veil":[0,2]},"looks":[{"curtains":4,"fold":1.7,"rays":1.6,"speed":2,"intensity":1.4,"light":1.3},{"curtains":1,"length":24,"fold":0.45,"rays":0.6,"speed":0.45,"duration":8,"intensity":0.8},{"color":"#ff2b47","top":"#a01cff","fringe":"#ffb0d0","rays":1.3}]},"supernova":{"forms":["Supernova"],"defaults":{"size":1,"intensity":1,"collapse":1,"blast":1,"fireball":1,"soot":1,"rays":1,"lensing":1,"pulsar":1,"sparks":1,"smoke":1,"granules":3,"star":"#ffb468","limb":"#d42a08","shock":"#bfe9ff","filament":"#ff4a2a","void":"#8a3dff"},"ranges":{"size":[0.6,1.6],"intensity":[0,3],"collapse":[0,2],"blast":[0.4,2],"fireball":[0,3],"soot":[0,2],"rays":[0,3],"lensing":[0,3],"pulsar":[0,2],"sparks":[0,3],"smoke":[0,3],"granules":[1.5,10]},"looks":[{"star":"#ffb468","limb":"#d42a08","shock":"#bfe9ff","filament":"#ff4a2a","void":"#8a3dff","size":1,"granules":3,"pulsar":1,"collapse":1,"soot":1},{"star":"#eef3ff","limb":"#3d6dff","shock":"#ffffff","filament":"#ff4fb0","void":"#5a3dff","size":1.2,"granules":5,"pulsar":1.4,"soot":0.7},{"star":"#fff2c4","limb":"#ff9a10","shock":"#fff0c8","filament":"#ffc040","void":"#ff5a2a","size":0.8,"granules":2.2,"pulsar":0,"collapse":1.5,"rays":1.6,"soot":1.4}]},"acid":{"forms":["Toxic Bloom","Corrosion Cloud"],"defaults":{"size":1,"speed":10,"glow":1,"drips":1,"fog":1,"bubbles":1,"iridescence":0.35,"corrosion":1,"cloudTime":8,"color":"#7cff2a","fogColor":"#bfd895","cloudColor":"#bfe08a"},"ranges":{"size":[0.4,2.5],"speed":[4,30],"glow":[0,3],"drips":[0,3],"fog":[0,2],"bubbles":[0,3],"iridescence":[0,1],"corrosion":[0,2],"cloudTime":[3,15]},"looks":[{"color":"#d8ff3a","fogColor":"#dcd8a0","cloudColor":"#e0eb86","glow":0.85},{"color":"#c24dff","fogColor":"#d2c0dc","cloudColor":"#b98ad8","bubbles":1.6},{"color":"#a0ff00","fogColor":"#c8e2a8","cloudColor":"#b0f070","glow":2.2,"fog":0.7,"iridescence":0.15}]},"plague-swarm":{"forms":["Plague Swarm"],"defaults":{"count":1,"size":1,"speed":1,"glow":1,"sync":0.6,"flock":1,"turbulence":1,"radius":1.15,"landing":0.32,"hold":3,"corrosion":1,"color":"#a8ff2a","color2":"#f0ff58","chitin":"#262619"},"ranges":{"count":[0.1,1],"size":[0.5,2.5],"speed":[0.4,2],"glow":[0,4],"sync":[0,1],"flock":[0,2],"turbulence":[0,3],"radius":[0.7,2.2],"landing":[0,0.8],"hold":[1,6],"corrosion":[0,1.5]},"looks":[{"glow":0.3,"size":1.35,"speed":1.25,"sync":0,"landing":0.5,"chitin":"#3d3420","color":"#c8ff3a","turbulence":1.2},{"glow":2.4,"size":0.7,"count":0.5,"sync":0.9,"speed":0.6,"turbulence":0.6,"landing":0.15,"color":"#d6ff4a","color2":"#ffd34a","chitin":"#121210"},{"color":"#6dff3a","color2":"#3affb4","glow":1.5,"corrosion":1.45,"hold":4.5,"radius":1.35}]},"arcane":{"forms":["Arcane Barrage","Aegis"],"defaults":{"missiles":8,"speed":24,"homing":4,"spread":1,"weave":0.6,"sparkles":1,"intensity":1,"shield":1.45,"duration":6,"hex":1,"distortion":1,"pulse":0.6,"anchor":"target","color":"#ff4fd8","core":"#ffe3fb","glow":"#b347ff"},"ranges":{"missiles":[1,12],"speed":[8,45],"homing":[2,8],"spread":[0,2],"weave":[0,2],"sparkles":[0,3],"intensity":[0.1,3],"shield":[0.8,3],"duration":[1,20],"hex":[0,3],"distortion":[0,3],"pulse":[0,3],"anchor":["target","caster"]},"looks":[{"color":"#4fc8ff","core":"#e6faff","glow":"#2f5bff"},{"color":"#ffb54a","core":"#fff4dc","glow":"#ff6a1a","hex":1.4},{"color":"#a35cff","core":"#f1e6ff","glow":"#2a0a6e","missiles":12,"weave":1.3,"homing":5.5}]},"starfall":{"forms":["Starfall"],"defaults":{"stars":18,"radius":3.2,"duration":1.6,"height":8.5,"angle":26,"speed":30,"trail":6,"size":1,"sparkles":1,"intensity":1,"sky":1,"night":1,"color":"#ff4fd8","core":"#fff1fc","glow":"#7a3dff"},"ranges":{"stars":[3,24],"radius":[1.5,6],"duration":[0.6,3],"height":[6,16],"angle":[0,50],"speed":[12,60],"trail":[1,9],"size":[0.4,2.5],"sparkles":[0,3],"intensity":[0.1,3],"sky":[0,2],"night":[0,2]},"looks":[{"stars":24,"duration":1.3,"angle":38,"speed":44,"trail":6,"size":0.75},{"stars":6,"size":1.7,"trail":7.5,"speed":24,"duration":1.8,"angle":18},{"color":"#b06cff","core":"#f3e8ff","glow":"#3b2dff","sky":1.3,"night":1.4}]},"frozen-lightning":{"forms":["Frozen Lightning"],"defaults":{"intensity":1,"branches":6,"jag":0.12,"thickness":1,"spurs":1,"freeze":1,"hold":1,"shatter":1,"mist":1,"glints":1,"frost":1,"core":"#e6f4ff","glow":"#4fc8ff","tint":"#a8dcff"},"ranges":{"intensity":[0.1,3],"branches":[0,8],"jag":[0.04,0.25],"thickness":[0.4,2.5],"spurs":[0,2],"freeze":[0.4,3],"hold":[0.2,3],"shatter":[0,3],"mist":[0,3],"glints":[0,3],"frost":[0,2]},"looks":[{"glow":"#3dffb0","core":"#e8fff4","tint":"#b8ffe8"},{"glow":"#9a5bff","core":"#f2e8ff","tint":"#c8b8ff","jag":0.16},{"glow":"#2f7dff","tint":"#5fa8ff","thickness":1.5,"spurs":1.6,"branches":8}]},"fire-tornado":{"forms":["Fire Tornado"],"defaults":{"size":1,"height":1,"spin":1,"duration":4.5,"wander":1,"temperature":1900,"intensity":1,"flames":1,"embers":1,"smoke":1,"dust":1,"haze":1,"scorch":1,"tint":"#ffffff"},"ranges":{"size":[0.4,2],"height":[0.4,1.8],"spin":[0.2,2.5],"duration":[1.5,10],"wander":[0,3],"temperature":[900,6500],"intensity":[0,3],"flames":[0,3],"embers":[0,3],"smoke":[0,3],"dust":[0,3],"haze":[0,3],"scorch":[0,2]},"looks":[{"size":1.35,"height":1.3,"spin":1.4,"embers":1.8,"smoke":1.5,"duration":6},{"temperature":6500,"tint":"#8fb8ff","smoke":0.2,"dust":0.4,"spin":1.6,"height":0.8},{"temperature":1450,"tint":"#ff5a4a","smoke":2.2,"flames":1.4,"haze":1.6}]},"black-flame":{"forms":["Black Flame"],"defaults":{"size":1,"height":1,"intensity":1,"absorb":1,"embers":1,"swirl":1,"smoke":1,"corruption":1,"knockback":1,"rim":"#8a3dff","core":"#efdcff"},"ranges":{"size":[0.5,1.8],"height":[0.5,1.8],"intensity":[0,3],"absorb":[0.2,2],"embers":[0,3],"swirl":[0,3],"smoke":[0,3],"corruption":[0,3],"knockback":[0,3]},"looks":[{"rim":"#ff3a1e","core":"#ffd9b8","embers":1.6,"swirl":1.4},{"rim":"#2dffc0","core":"#dafff2","absorb":0.8,"smoke":0.5},{"rim":"#ffae3a","core":"#fff3d6","absorb":1.6,"intensity":1.4,"height":1.25,"embers":0.6}]}}
`);

const SIZE: Record<string, string[]> = {
  "plague-swarm": ["size", "radius"], acid: ["size"], starfall: ["size", "radius"], arcane: ["shield", "spread"],
  fissure: ["width", "reach", "depth"], "lava-geyser": ["height", "width"], earth: ["size", "height", "meteorSize"],
  "ember-swarm": ["size", "radius"], phoenix: ["size"], fire: ["size"], "black-flame": ["size", "height"],
  "fire-tornado": ["size", "height"], "frozen-lightning": ["thickness", "spurs"], "absolute-zero": ["radius"],
  blizzard: ["radius"], ice: ["size", "wallHeight", "wallWidth"], "aurora-veil": ["height", "length"],
  "solar-flare": ["size"], supernova: ["size"], light: ["width", "sigil", "lance"], "ball-lightning": ["size", "reach"],
  thunderstorm: ["radius"], lightning: ["crawl", "cloud"], portal: ["size", "reach"], void: ["size"],
  tsunami: ["height", "width"], water: ["size", "height"], "dust-devils": ["size", "spread"], wind: ["size", "slashSize"],
};
const POWER: Record<string, string[]> = {
  "plague-swarm": ["glow", "corrosion"], acid: ["glow", "drips", "bubbles"], starfall: ["intensity", "sparkles"],
  arcane: ["intensity", "sparkles"], fissure: ["intensity", "debris"], "lava-geyser": ["intensity", "surge", "bombs"],
  earth: ["debris", "dust", "crack", "shake"], "ember-swarm": ["glow", "exposure"], phoenix: ["intensity", "embers"],
  fire: ["intensity", "embers"], "black-flame": ["intensity", "embers"], "fire-tornado": ["intensity", "flames"],
  "frozen-lightning": ["intensity", "glints"], "absolute-zero": ["frost", "glints", "shards"],
  blizzard: ["strength", "snow", "streaks"], ice: ["glints", "shards", "mist", "nova"], "aurora-veil": ["intensity", "light"],
  "solar-flare": ["intensity", "sparks"], supernova: ["intensity", "sparks"], light: ["intensity", "glow"],
  "ball-lightning": ["intensity", "sparks"], thunderstorm: ["intensity", "strikes"], lightning: ["intensity", "sparks"],
  portal: ["stream", "sparks", "swirl"], void: ["gravity", "disk", "tendrils"], tsunami: ["foam", "spray", "mist"],
  water: ["droplets", "splash", "mist"], "dust-devils": ["strength", "dust", "streaks"], wind: ["strength", "dust", "streaks"],
};
const SHARED: Record<string, string> = {
  height: "height", duration: "duration", hold: "hold", flight: "speed", haze: "haze", smoke: "smoke", dust: "dust",
  mist: "mist", sparks: "sparks", embers: "embers", debris: "debris", scorch: "scorch", frost: "frost", glints: "glints",
};
const COLOURS: Record<string, string[]> = {
  "plague-swarm": ["color", "color2"], acid: ["color", "fogColor"], starfall: ["color", "glow"], arcane: ["color", "glow"],
  fissure: ["tint"], "lava-geyser": ["tint"], earth: ["rockColor", "dustColor"], "ember-swarm": ["arcaneColor", "ash"],
  phoenix: ["tint"], fire: ["tint"], "black-flame": ["rim", "core"], "fire-tornado": ["tint"], "frozen-lightning": ["glow", "tint"],
  "absolute-zero": ["tint", "glow"], blizzard: ["glow", "air"], ice: ["tint", "glow"], "aurora-veil": ["color", "top"],
  "solar-flare": ["color", "core"], supernova: ["star", "shock"], light: ["color", "core"], "ball-lightning": ["plasma", "glow"],
  thunderstorm: ["glow", "core"], lightning: ["glow", "core"], portal: ["rim", "core"], void: ["edge", "tint"],
  tsunami: ["tint", "foamColor"], water: ["tint"], "dust-devils": ["sand", "air"], wind: ["air", "dustColor"],
};

/** The block's control ranges (block.json). */
const BLOCK = { size: [0.4, 2], intensity: [0.25, 2.5], speed: [0.1, 2], particles: [0.1, 2], shake: [0, 2], tune: [0.25, 2.5], wind: [0, 12], direction: [-180, 180] } as const;

const slug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const moduleOf = (spell: ElementSpellId): string => {
  const found = Object.entries(SPELLS).find(([, m]) => m.forms.some((form) => slug(form) === spell));
  assert.ok(found, `no module casts ${spell}`);
  return found[0];
};
const LOOK_INDEX = { first: 0, second: 1, third: 2 } as const;

/** The spell's settings for these controls, as tuning.js settingsFor makes them (not clamped), then `params` outright. */
function settings(spell: ElementSpellId, c: ElementControls): Record<string, number | string> {
  const id = moduleOf(spell), m = SPELLS[id];
  const look = c.look && c.look !== "own" ? m.looks[LOOK_INDEX[c.look]] : {};
  const out: Record<string, number | string> = { ...m.defaults, ...look };
  for (const key of Object.keys(out)) {
    const v = out[key];
    if (typeof v !== "number") continue;
    let k = 1;
    if (SIZE[id]?.includes(key)) k *= c.size ?? 1;
    if (POWER[id]?.includes(key)) k *= c.intensity ?? 1;
    for (const [tune, setting] of Object.entries(SHARED)) if (setting === key) k *= c.tune?.[tune as keyof typeof SHARED] ?? 1;
    out[key] = v * k;
  }
  Object.assign(out, c.params);
  if (c.color) { const [main, second] = COLOURS[id] ?? []; if (main) out[main] = c.color.main; if (second) out[second] = c.color.second; }
  return out;
}

const ARMIES = ["empire", "kwind", "sun", "ivory"] as const;
const RANKS = ["p", "n", "b", "r", "q", "k"] as const;
const MOMENTS: ElementMoment[] = ["capture", "guard", "check", "mate", "castle", "promote", "flourish"];
const TIERS = ["low", "medium", "high", "ultra"] as const;

/** Every context the table lists for a spell, each with every victim and tier. */
function contexts(spell: ElementSpellId): LookContext[] {
  const who = LOOKS[spell].who, out: LookContext[] = [];
  for (const army of who.army === "every" ? ARMIES : [who.army])
    for (const rank of who.ranks) for (const moment of who.moments) for (const victim of [undefined, ...RANKS])
      for (const tier of [undefined, ...TIERS]) for (const reduced of [false, true]) out.push({ army, rank, moment, victim, tier, reduced });
  return out;
}

let problems: string[] | null = null;
const check = (ok: boolean, message: string) => { if (ok) return; if (problems) problems.push(message); else assert.fail(message); };
const inRange = (v: number, [lo, hi]: readonly [number, number], what: string) => check(v >= lo - 1e-9 && v <= hi + 1e-9, `${what} = ${v} is outside [${lo}, ${hi}]`);

test("the fixture is the library's spells.json, where the vendored copy is present", () => {
  const root = join(fileURLToPath(new URL(".", import.meta.url)), "../../web/src/scene/vfx/elements");
  const find = (dir: string): string | null => {
    if (!existsSync(dir)) return null;
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (name === "spells.json") return path;
      if (statSync(path).isDirectory()) { const hit = find(path); if (hit) return hit; }
    }
    return null;
  };
  const file = find(root);
  if (!file) return;
  const vendored = JSON.parse(readFileSync(file, "utf8")) as { id: string; settings: Record<string, { default: unknown; range?: unknown[] }> }[];
  for (const m of vendored) {
    assert.ok(SPELLS[m.id], m.id);
    for (const [key, s] of Object.entries(m.settings)) {
      assert.deepEqual(SPELLS[m.id].defaults[key], s.default, `${m.id}.${key} default`);
      if (s.range && typeof s.range[0] === "number") assert.deepEqual(SPELLS[m.id].ranges[key], s.range.slice(0, 2), `${m.id}.${key} range`);
    }
  }
});

test("the 39 spells, each with a look, each cast by some library module", () => {
  assert.equal(ELEMENT_SPELL_IDS.length, 39);
  assert.deepEqual(Object.keys(LOOKS).sort(), [...ELEMENT_SPELL_IDS].sort());
  const forms = Object.values(SPELLS).flatMap((m) => m.forms.map(slug)).sort();
  assert.deepEqual(forms, [...ELEMENT_SPELL_IDS].sort());
});

test("who casts what is the contract's table", () => {
  const owner = (army: string, ranks: string[], spells: ElementSpellId[]) => {
    for (const spell of spells) { assert.equal(LOOKS[spell].who.army, army, spell); assert.deepEqual([...LOOKS[spell].who.ranks].sort(), ranks.sort(), spell); }
  };
  owner("empire", ["b"], ["arcane-barrage", "rift", "portal"]);
  owner("empire", ["q"], ["starfall", "singularity", "black-flame"]);
  owner("kwind", ["b"], ["chain-arc", "ball-lightning", "toxic-bloom", "corrosion-cloud"]);
  owner("kwind", ["q"], ["thunderstrike", "thunderstorm", "plague-swarm", "cyclone"]);
  owner("sun", ["b"], ["fireball", "ember-swarm", "radiant-lance", "lava-geyser"]);
  owner("sun", ["q"], ["judgment", "inferno", "solar-flare", "fire-tornado", "phoenix"]);
  owner("ivory", ["b"], ["glacial-spike", "tidal-lance", "geyser"]);
  owner("ivory", ["q"], ["absolute-zero", "tsunami", "frozen-lightning"]);
  assert.deepEqual(LOOKS.supernova.who, { army: "sun", ranks: ["k"], moments: ["mate"] });
  assert.deepEqual(LOOKS.blizzard.who, { army: "ivory", ranks: ["k"], moments: ["mate"] });
  assert.deepEqual(LOOKS["ice-wall"].who, { army: "ivory", ranks: ["k"], moments: ["castle"] });
  for (const spell of ["aegis", "aurora-veil", "wind-slash", "dust-devils", "upheaval", "fissure", "meteor"] as const) assert.equal(LOOKS[spell].who.army, "every", spell);
  assert.deepEqual([...LOOKS.aegis.who.moments].sort(), ["check", "guard", "mate"]);
});

test("every control is inside the block's range and every setting inside the spell's own, for every caster, tier and victim", () => {
  problems = [];
  for (const spell of ELEMENT_SPELL_IDS) {
    const id = moduleOf(spell), ranges = SPELLS[id].ranges;
    for (const context of contexts(spell)) {
      const c = elementLook(spell, context), what = `${spell} ${JSON.stringify(context)}`;
      for (const key of ["size", "intensity", "speed", "particles", "shake"] as const) {
        assert.equal(typeof c[key], "number", `${what}: ${key} is set, not left at the demo's default`);
        inRange(c[key]!, BLOCK[key], `${what} ${key}`);
      }
      assert.ok(c.look && ["own", "first", "second", "third"].includes(c.look), `${what} look`);
      assert.ok(c.color, `${what}: own colours are on`);
      for (const hex of [c.color.main, c.color.second]) assert.match(hex, /^#[0-9a-f]{6}$/, `${what} colour`);
      for (const [key, v] of Object.entries(c.tune ?? {})) { assert.ok(key in SHARED, `${what} tune.${key}`); inRange(v!, BLOCK.tune, `${what} tune.${key}`); }
      if (c.wind) { inRange(c.wind.speed, BLOCK.wind, `${what} wind`); inRange(c.wind.direction, BLOCK.direction, `${what} wind.direction`); }
      for (const key of Object.keys(c.params ?? {})) assert.ok(key in SPELLS[id].defaults, `${what}: ${id} has no setting ${key}`);
      for (const [key, v] of Object.entries(settings(spell, c))) {
        const r = ranges[key];
        if (!r) { if (typeof v === "string" && v.startsWith("#")) assert.match(v, /^#[0-9a-f]{6}$/, `${what} ${key}`); continue; }
        if (typeof r[0] === "number") inRange(v as number, r as [number, number], `${what} ${id}.${key}`);
        else check(r.includes(v), `${what} ${id}.${key} = ${v} is not one of ${r.join(", ")}`);
      }
    }
  }
  const found = [...new Set(problems.map((p) => p.replace(/\{[^}]*\}/, "")))];
  problems = null;
  assert.deepEqual(found, []);
});

test("every look is set, not left at the demo's defaults", () => {
  for (const spell of ELEMENT_SPELL_IDS) {
    const row = LOOKS[spell];
    assert.ok(row.why.length > 20, `${spell}: says why`);
    const c = elementLook(spell, { army: row.who.army === "every" ? "kwind" : row.who.army, rank: row.who.ranks[0], moment: row.who.moments[0] });
    const changed = (["size", "intensity", "speed", "particles", "shake"] as const).filter((key) => c[key] !== 1).length
      + Object.keys(c.tune ?? {}).length + Object.keys(c.params ?? {}).length;
    assert.ok(changed >= 3, `${spell}: at least three controls moved off the demo's 1`);
  }
});

// Intensity is each spell's own brightness trim on the match's grade (Judgment's shaft is far brighter than a Fireball at
// the same value), so a Queen's weight is compared by how hard her blows land.
test("a Queen's spells land harder than a Bishop's, kingdom by kingdom", () => {
  for (const army of ARMIES) {
    const mean = (rank: "b" | "q", key: "intensity" | "shake") => {
      const spells = ELEMENT_SPELL_IDS.filter((s) => LOOKS[s].who.army === army && LOOKS[s].who.ranks.includes(rank) && LOOKS[s].who.moments.includes("capture"));
      return spells.reduce((sum, s) => sum + elementLook(s, { army, rank, moment: "capture" })[key]!, 0) / spells.length;
    };
    assert.ok(mean("q", "shake") > mean("b", "shake"), `${army} shake`);
  }
});

test("the Aegis: quiet in check, bright and shaking at the mate, the guard dome as tall as the piece under it", () => {
  for (const army of ARMIES) {
    const check = elementLook("aegis", { army, rank: "k", moment: "check" }), mate = elementLook("aegis", { army, rank: "k", moment: "mate" });
    assert.ok(check.intensity! < mate.intensity!, army);
    assert.ok((check.params!.distortion as number) < (mate.params!.distortion as number), army);
    assert.equal(check.shake, 0, "a check does not shake the camera");
    assert.ok(mate.shake! > 0.5);
    assert.ok((check.params!.duration as number) >= 15, "the check dome is held: the runtime releases it");
    assert.notDeepEqual(check.color, elementLook("aegis", { army: army === "sun" ? "ivory" : "sun", rank: "k", moment: "check" }).color, "each kingdom's own colours");
  }
  // The dome's radius (shield, library metres) covers the piece's height (PIECE_HEIGHT, board units) at the look scale.
  const HEIGHT = { p: 0.78, n: 1.0, b: 1.04, r: 0.98, q: 1.32, k: 1.48 } as const, unitsPerMetre = BOARD_SCALE;
  assert.equal(LOOK_METRES_PER_SQUARE, BOARD_TILE / BOARD_SCALE);
  for (const victim of ["p", "n", "b", "r", "q"] as const) {
    const c = elementLook("aegis", { army: "empire", rank: "b", moment: "guard", victim });
    const radius = (settings("aegis", c).shield as number) * unitsPerMetre;
    assert.ok(radius >= HEIGHT[victim] * 0.95 && radius <= HEIGHT[victim] * 1.4, `${victim}: radius ${radius.toFixed(2)}`);
  }
  const check = settings("aegis", elementLook("aegis", { army: "empire", rank: "k", moment: "check" }));
  assert.ok((check.shield as number) * unitsPerMetre >= HEIGHT.k * 0.95, "the King's dome covers the King");
});

test("every kingdom wears its own colours on the shared spells", () => {
  for (const spell of ELEMENT_SPELL_IDS.filter((s) => LOOKS[s].who.army === "every")) {
    const who = LOOKS[spell].who;
    const colours = ARMIES.map((army) => JSON.stringify(elementLook(spell, { army, rank: who.ranks[0], moment: who.moments[0] }).color));
    assert.equal(new Set(colours).size, 4, spell);
  }
});

test("the tier leaves the particle budget alone (the library's tier scales it), and the photosensitive option takes the shake away", () => {
  const base = elementLook("thunderstrike", { army: "kwind", rank: "q", moment: "capture" });
  for (const tier of TIERS) assert.equal(elementLook("thunderstrike", { army: "kwind", rank: "q", moment: "capture", tier }).particles, base.particles);
  const reduced = elementLook("thunderstrike", { army: "kwind", rank: "q", moment: "capture", reduced: true });
  assert.equal(reduced.shake, 0);
  assert.ok(reduced.intensity! <= 1);
});

test("asking does not change the table", () => {
  const before = JSON.stringify(LOOKS);
  for (const spell of ELEMENT_SPELL_IDS) for (const army of ARMIES) for (const moment of MOMENTS) {
    const c = elementLook(spell, { army, rank: "q", moment, tier: "low" });
    if (c.params) c.params.mutated = 1;
    if (c.tune) c.tune.height = 2;
  }
  assert.equal(JSON.stringify(LOOKS), before);
});
