import { useTranslation } from "react-i18next";
import { posterOf } from "./puppyApi";
import s from "./puppy.module.css";

/**
 * The buddy race (PUP-005), at the end of a round played with a friend: both puppies,
 * each at its own stage, run along the track and both reach the flag. No ranking is
 * kept or shown; the stars under it are each child's own. With calm motion the puppies
 * are simply shown at the finish.
 */
export default function PuppyRace({ you = "s1", them = "s1", calm = false }) {
  const { t } = useTranslation();
  return (
    <figure className={`${s.race} ${calm ? s.raceCalm : ""}`} aria-label={t("puppy.raceAria", "Both puppies raced to the finish")}>
      <div className={s.track} aria-hidden="true">
        <span className={s.flag}>🏁</span>
        <img className={`${s.runner} ${s.runnerYou}`} src={posterOf(you)} alt="" />
        <img className={`${s.runner} ${s.runnerThem}`} src={posterOf(them)} alt="" />
      </div>
      <figcaption className={s.raceText}>{t("puppy.raceDone", "Both puppies reached the finish!")}</figcaption>
    </figure>
  );
}
