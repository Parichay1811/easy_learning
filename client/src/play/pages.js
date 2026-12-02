// The "Play now" pages (LOOP-006), each its own chunk: the start page fetches the
// round's chunk while it waits (RoleSelect), so "Play now" opens at once.
import { lazyPage } from "../utils/lazyPage";

export const PlayPage = lazyPage(() => import("./PlayPage"));
// The optional camera stop: the camera games and MediaPipe load only if it is chosen.
export const PlayCamera = lazyPage(() => import("./PlayCamera"));
