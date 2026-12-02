import { useState } from "react";
import { useTranslation } from "react-i18next";
import { FaRoute, FaStar } from "react-icons/fa";
import JourneyMap from "../../components/journey/JourneyMap";
import GrowthShelf from "../../components/journey/GrowthShelf";
import { isGrowth } from "../../components/journey/words";
import TabBar from "./TabBar";
import { useMedia } from "./hooks";
import h from "./TodayHub.module.css";

/**
 * The student dashboard's first view: progress, badges and the journey map. What to do
 * today (the welcome, "What next?", today's discovery) moved to Home as today's adventure
 * (LOOP-003): Home is the one place to start; the dashboard is where progress is kept.
 *
 * Big screens show the numbers, the map and the badges together; phones and tablets show
 * one part at a time (My stars / My journey).
 *
 *   <TodayHub journey={useJourney()} classic={<ClassicOverview … />} achievements={…} … />
 */
export default function TodayHub({ journey, classic, achievements, now, onGoTab }) {
  const { t } = useTranslation();
  const wide = useMedia("(orientation: landscape) and (min-width: 1100px) and (min-height: 600px)");
  const [part, setPart] = useState("me");

  const hasGrowth = (achievements || []).some(isGrowth);
  const hasMap = Boolean(journey.journey);
  const parts = [
    { key: "me", label: t("journey.parts.me", "My stars"), Icon: FaStar },
    ...(!wide && (hasMap || hasGrowth) ? [{ key: "journey", label: t("journey.parts.journey", "My journey"), Icon: FaRoute }] : []),
  ];
  const active = parts.some((p) => p.key === part) ? part : "me";

  const map = hasMap ? <JourneyMap journey={journey.journey} className={h.map} /> : null;
  const growth = <GrowthShelf achievements={achievements} now={now} onSeeAll={() => onGoTab?.("achievements")} className={h.growth} limit={wide ? 4 : 7} />;

  let body;
  if (wide) {
    body = (
      <div className={h.wide}>
        <div className={h.me}>{classic}</div>
        {map}
        {growth}
      </div>
    );
  } else if (active === "journey") {
    body = <div className={h.journeyPart}>{map}{growth}</div>;
  } else {
    body = <div className={h.me}>{classic}</div>;
  }

  return (
    <div className={h.hub} data-layout={wide ? "wide" : "compact"} data-today-hub="">
      {parts.length > 1 && !wide && (
      <TabBar
        variant="seg"
        tabs={parts}
        active={active}
        onChange={setPart}
        idPrefix="sd-today"
        label={t("journey.parts.label", "Today")}
        className={h.seg}
      />
      )}
      <div
        role="tabpanel"
        id={`sd-today-panel-${active}`}
        aria-labelledby={`sd-today-tab-${active}`}
        className={h.part}
        data-part={active}
      >
        {body}
      </div>
    </div>
  );
}
