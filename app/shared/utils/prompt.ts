export const updateCommandPromptValue = (
  commandPromptRef: React.RefObject<HTMLInputElement>,
  value: string
) => {
  if (commandPromptRef.current) {
    commandPromptRef.current.value = value;
  }
};
