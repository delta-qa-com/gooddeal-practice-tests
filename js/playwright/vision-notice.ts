// Says once, before the run, why the Vision tests are skipped: without DELTAQA_API_KEY they are.
import { skipReason, visionEnabled } from '../shared/run.cjs';

export default function visionNotice() {
  if (!visionEnabled) console.warn(skipReason);
}
