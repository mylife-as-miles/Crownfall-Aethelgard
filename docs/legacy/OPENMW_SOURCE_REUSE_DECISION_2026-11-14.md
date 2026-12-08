# OpenMW source reuse decision — 14 November 2026

Reference: `OpenMW/openmw`, master pinned to
[`57e437a85b312f31fb6c110e28e5a6f3ab9f60bc`][commit].
Actual AI sequence, wander, activation, avoidance and actor-processing bodies were
inspected. No OpenMW source was copied or ported into Crownfall; no engine, assets,
dependencies, build or licence change is included.

## Useful implementations actually present

1. [AI package insertion and return travel][stack] explicitly handle priority,
   cancellation and return after an interruption. [Completion][complete] removes
   the exact executed package, including when execution itself changes the queue.
   [Typed package serialization][save] persists package-specific state, and
   [wander resumption][resume] rebuilds a path to its retained destination.
   A suitable Crownfall feature is durable interrupted-job progress: retain the
   actual phase, target and owned lease, then resume only when the current schedule,
   source geometry and equipment still permit that job. Travel must not earn work.
2. [Temporary door avoidance][avoid] interrupts nearby actors until the doorway
   clears. A suitable Crownfall feature is a local courtesy-yield action that walks
   to a qualified free stand and later resumes the interrupted intention. OpenMW's
   direct movement/random-direction retries cannot replace Crownfall's certified
   routes, exact bodies, hazard clearance or real arrivals.

The [activation package][activate] approaches without pathfinding and can repeatedly
activate for original-game compatibility; it is not a suitable workstation-contact
implementation to transplant. [Actor updates][range] restrict AI by player distance,
and [wander fast-forward][fast] relocates actors. These do not establish Crownfall's
required persistent offscreen lives and must not bypass its physical journeys.

## Licence decision before a source port

The [README][readme] declares GPLv3 and [LICENSE][license] contains the GPLv3 terms.
The inspected AI files declare no separate permissive exception. Translating their
bodies into TypeScript does not remove those terms. Distributing a derived combined
browser application would require appropriate GPL compliance and corresponding
source for recipients. That does not inherently require public GitHub or relicensing
game assets; it is also not permission to silently change Crownfall's MIT licensing.

Separately licensed exceptions were found: MIT [sol3][sol], [oics][oics] and
[Base64][base64], plus the BSD-style [GL debug utility][gldebug]. They do not provide
the relevant NPC/package systems, so importing them would not fulfil this behaviour
work. No GPL-derived patch has been prepared.

If Crownfall keeps an MIT-only implementation, these findings can inform functional
requirements for independently written behaviour, clearly labelled as research rather
than copied OpenMW source. Actual source adoption needs a scoped licensing decision
first. The independently licensed OpenGothic action-queue work is a separate change.

[commit]: https://github.com/OpenMW/openmw/commit/57e437a85b312f31fb6c110e28e5a6f3ab9f60bc
[stack]: https://github.com/OpenMW/openmw/blob/57e437a85b312f31fb6c110e28e5a6f3ab9f60bc/apps/openmw/mwmechanics/aisequence.cpp#L386
[complete]: https://github.com/OpenMW/openmw/blob/57e437a85b312f31fb6c110e28e5a6f3ab9f60bc/apps/openmw/mwmechanics/aisequence.cpp#L348
[save]: https://github.com/OpenMW/openmw/blob/57e437a85b312f31fb6c110e28e5a6f3ab9f60bc/apps/openmw/mwmechanics/aisequence.cpp#L536
[resume]: https://github.com/OpenMW/openmw/blob/57e437a85b312f31fb6c110e28e5a6f3ab9f60bc/apps/openmw/mwmechanics/aiwander.cpp#L241
[avoid]: https://github.com/OpenMW/openmw/blob/57e437a85b312f31fb6c110e28e5a6f3ab9f60bc/apps/openmw/mwmechanics/aiavoiddoor.cpp#L25
[activate]: https://github.com/OpenMW/openmw/blob/57e437a85b312f31fb6c110e28e5a6f3ab9f60bc/apps/openmw/mwmechanics/aiactivate.cpp#L23
[range]: https://github.com/OpenMW/openmw/blob/57e437a85b312f31fb6c110e28e5a6f3ab9f60bc/apps/openmw/mwmechanics/actors.cpp#L1575
[fast]: https://github.com/OpenMW/openmw/blob/57e437a85b312f31fb6c110e28e5a6f3ab9f60bc/apps/openmw/mwmechanics/aiwander.cpp#L770
[readme]: https://github.com/OpenMW/openmw/blob/57e437a85b312f31fb6c110e28e5a6f3ab9f60bc/README.md#L9
[license]: https://github.com/OpenMW/openmw/blob/57e437a85b312f31fb6c110e28e5a6f3ab9f60bc/LICENSE
[sol]: https://github.com/OpenMW/openmw/blob/57e437a85b312f31fb6c110e28e5a6f3ab9f60bc/extern/sol3/sol/utility/is_integer.hpp
[oics]: https://github.com/OpenMW/openmw/blob/57e437a85b312f31fb6c110e28e5a6f3ab9f60bc/extern/oics/ICSPrerequisites.cpp
[base64]: https://github.com/OpenMW/openmw/blob/57e437a85b312f31fb6c110e28e5a6f3ab9f60bc/extern/Base64/Base64.h
[gldebug]: https://github.com/OpenMW/openmw/blob/57e437a85b312f31fb6c110e28e5a6f3ab9f60bc/components/debug/gldebug.cpp
