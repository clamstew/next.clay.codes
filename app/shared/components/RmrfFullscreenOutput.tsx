import { useTranslation } from "react-i18next";

interface RmrfFullscreenOutputProps {
  onRecover: () => void;
}

export const RmrfFullscreenOutput = ({
  onRecover,
}: RmrfFullscreenOutputProps) => {
  const { t } = useTranslation();

  return (
    <div
      className="trmrf"
      role="alertdialog"
      aria-label={t("a11y.rmrfOverlay")}
    >
      <div>{t("rmrf.oops")}</div>
      <p className="recover">
        {t("rmrf.recoverBefore")} <kbd>Esc</kbd> {t("rmrf.recoverOr")}{" "}
        <button type="button" className="tcmd" onClick={onRecover}>
          {t("rmrf.restore")}
        </button>{" "}
        {t("rmrf.recoverAfter")}
      </p>
    </div>
  );
};

export default RmrfFullscreenOutput;
