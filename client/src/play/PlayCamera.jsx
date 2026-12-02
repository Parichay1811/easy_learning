import { useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import ARStage from "../ar/core/ARStage";
import { getGame } from "../ar/catalog/games";
import { useDeviceVoice } from "./useDeviceVoice";
import { DEMO_CAMERA_GAME } from "./demoRound";

// The demo's optional last stop (/play/camera): one easy camera game, Ball Pop.
// The camera picture never leaves the device (MediaPipe runs in the page) and the
// round is not kept for upload (`demo`: ARStage -> telemetry localOnly). "All done"
// goes back to the demo's end screen.
export default function PlayCamera() {
  useDeviceVoice();
  const { t } = useTranslation();
  const navigate = useNavigate();
  const done = useCallback(() => navigate("/play", { replace: true, state: { after: "camera" } }), [navigate]);
  return (
    <ARStage
      game={getGame(DEMO_CAMERA_GAME)}
      demo
      onExit={done}
      onNext={null}
      exitLabel={t("play.camera.done", "All done")}
    />
  );
}
