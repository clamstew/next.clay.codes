interface RmrfFullscreenOutputProps {
  onRecover: () => void;
}

export const RmrfFullscreenOutput = ({
  onRecover,
}: RmrfFullscreenOutputProps) => {
  return (
    <div className="trmrf" role="alertdialog" aria-label="Command joke overlay">
      <div>💥 Oops! 🤐</div>
      <p className="recover">
        Press <kbd>Esc</kbd> or{" "}
        <button type="button" className="tcmd" onClick={onRecover}>
          restore
        </button>{" "}
        to recover
      </p>
    </div>
  );
};

export default RmrfFullscreenOutput;
