# Actual source terrain CPU check

Partitioned the two real private GLBs and derived their coarse terrain in Meshoptimizer. Every retained border vertex equals its source value, all source triangles appear in exactly one fine tile and source positions remain unchanged. Counts exclude the generated exterior land.

This verifies CPU data retention only. An early live terrain capture reported ready but showed missing ground and was rejected. The shared WebGL uploader defect was reproduced and corrected separately; page publication remains guarded off until a fresh actual-world visual check. This is not a runtime, visual, FPS or physical Quest pass.
