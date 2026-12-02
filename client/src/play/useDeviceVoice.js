import { useEffect, useState } from "react";
import { setDeviceVoiceOnly } from "../utils/narrator";

/**
 * While a "Play now" page is open, the narrator never asks the server for the
 * voice (utils/narrator.js): the demo sends nothing. Set while the page is first
 * drawn, before the question card's own effects can preload a sentence.
 */
export function useDeviceVoice() {
  useState(() => {
    setDeviceVoiceOnly(true);
    return true;
  });
  useEffect(() => {
    setDeviceVoiceOnly(true);
    return () => setDeviceVoiceOnly(false);
  }, []);
}
