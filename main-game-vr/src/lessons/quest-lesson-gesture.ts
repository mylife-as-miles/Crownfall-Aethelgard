import { HAND_BONES, HAND_POSES, INDEX_TIP, JOINT_COUNT, blendPose, handJoints, type HandPose } from '../../../web/src/scene/xr/tutorial/ghostPoses';
import type { QuestLessonGesture } from './quest-lessons';

const POINT: HandPose = { curl: [0.52, 0.05, 0.85, 0.92, 0.95], spread: 0.28, pinch: 0 };

/** Draws the First Lesson's hand joints on a small, separate texture beside the Quest caption. */
export class QuestLessonHand {
  private readonly joints = new Float32Array(JOINT_COUNT * 3);
  private readonly pose = { curl: [0, 0, 0, 0, 0], spread: 0, pinch: 0 };

  draw(context: CanvasRenderingContext2D, gesture: QuestLessonGesture, time: number): void {
    const phase = time % 2.6;
    const press = Math.max(0, Math.min(1, phase / 0.65, (1.85 - phase) / 0.35));
    handJoints(gesture === 'pinch' ? blendPose(HAND_POSES.reach, HAND_POSES.pinch, press, this.pose) : POINT, this.joints);
    const { width, height } = context.canvas;
    context.clearRect(0, 0, width, height);
    context.save();
    context.globalAlpha = Math.min(0.86, phase * 4, (2.6 - phase) * 4);
    context.translate(width * 0.51, height * 0.85 - (gesture === 'poke' ? press * 14 : 0));
    context.lineCap = context.lineJoin = 'round';
    const x = (joint: number) => this.joints[joint * 3]! * 560;
    const y = (joint: number) => this.joints[joint * 3 + 2]! * 520 - this.joints[joint * 3 + 1]! * 220;
    context.beginPath();
    for (const [from, to] of HAND_BONES) {
      context.moveTo(x(from), y(from));
      context.lineTo(x(to), y(to));
    }
    context.strokeStyle = '#e0a948';
    context.lineWidth = 10;
    context.stroke();
    context.strokeStyle = '#f4ead2';
    context.lineWidth = 5;
    context.stroke();
    if (gesture === 'poke' && press > 0.9) {
      context.beginPath();
      context.arc(x(INDEX_TIP), y(INDEX_TIP), 11, 0, Math.PI * 2);
      context.lineWidth = 2;
      context.strokeStyle = '#ffe1a0';
      context.stroke();
    }
    context.restore();
  }
}
