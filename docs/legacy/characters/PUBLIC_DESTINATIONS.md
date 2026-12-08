# Measured public destinations

The v3 site files extend the existing population presentation to the two measured
well/courtyard areas and their adjoining lanes. They do not create houses, change
routines, certify a journey from home, complete work, or change village facts.

The source roster remains 100 residents in 25 households. There are 130 explicit
resident/place bindings for 90 residents. Every bound resident has a distinct fixed
exterior destination; no shared workstation or seat is inferred. Other locations
and unsupported actions remain held. Presentation still requires the pinned art,
valid source identity, actual motion evidence and offscreen/initial admission.

The authoring bake reads the original Desktop and compact GLBs. Terrain contacts,
Recast connectivity, whole capsule support, rigid triangle clearance and water
exclusion are checked on those sources. MASK bark/branches remain rigid; identified
two-sided canopy/groundcover cards are excluded. Triangles outside the complete
proof envelope are rejected by bounds, not silently omitted inside it. Original
source buffers are unchanged. The per-person proxy is 0.85m radius and 2.1m height;
this is a conservative sampled-motion budget, not continuous articulated collision.

The Desktop proof contains 171 cleared point/short-approach pairs; compact has 168.
The private motion record includes the existing crowd samples, added idle/talk
samples at 60Hz for public-space adults, and spinner idle/talk at both Desktop
levels and Quest. Every sample is bound to exact published body, clip, manifest
and prop hashes. Spinner's optimized CPU sampler was checked against Three's
actual skinning at the sampled validation vertices. These samples do not repair
cape deformation or qualify unrelated work, locomotion, sitting or crossfades.

An offline 48-point daily sweep preserves unsupported activities and checks
qualified capsules for overlap. At 09:00, 11 residents qualify; at 11:00, one; at
16:00, ten. These are eligibility counts, not numbers actually drawn in a camera.
The real saved clock is unchanged (initially 09:00; four real seconds/world minute).
It is never frozen or advanced to stage a screenshot.

Rebuild the metadata from separately measured source proofs and motion evidence:

```sh
main-game-vr/node_modules/.bin/tsx scripts/characters/build-ealdholt-public-sites.mts \
  --profile desktop --proof /PRIVATE/site-base-desktop.json \
  --motion /PRIVATE/motion-evidence.json --output-dir /PRIVATE/output
```

Use `--profile quest` and its matching proof for the compact source. Candidate
coordinates must match cleared source anchors, and the complete certificate is
validated before output. Inputs and outputs must stay in the private project asset
path. The two output files are `ealdholt-population-desktop-public-destinations-v3.json`
and `ealdholt-population-quest-public-destinations-v3.json`. The matching manifest
records exact sizes and SHA-256 hashes. Configure them through the existing
`VITE_ELDERBLOOM_POPULATION_SITE_INPUT` profiles beside the matching model URL;
never replace the model/source hash with the site's hash.

Private release publication and actual scene evidence are recorded in the world
integration ledger. A roster, certificate sweep or successful build alone is not
acceptance of a populated village. Physical Quest, full-day continuous travel,
interior/home destinations, weather interruptions and complete work interactions
remain outstanding.
