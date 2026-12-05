import { useLayoutEffect, useRef } from "react";

// Largest font size (px) at which every text fits its box; all texts in the group share it.
// padX / padY: the box's padding on both sides together.
export function fitText(texts, { min = 14, max = 80, padX = 40, padY = 32 } = {}) {
  const shown = texts.filter(Boolean);
  if (shown.length === 0) return;

  const fits = () =>
    shown.every((text) => {
      const box = text.parentElement;
      const room = box.clientWidth - padX;
      return text.offsetHeight <= box.clientHeight - padY && text.scrollWidth <= room && text.offsetWidth <= room;
    });

  let low = min;
  let high = max;
  while (low < high) {
    const size = Math.ceil((low + high) / 2);
    shown.forEach((text) => { text.style.fontSize = `${size}px`; });
    if (fits()) low = size;
    else high = size - 1;
  }
  shown.forEach((text) => { text.style.fontSize = `${low}px`; });
}

// Re-fits whenever the watched element changes size (window resize, phone rotation)
export function useFitText(watchRef, textRefs, options, deps) {
  useLayoutEffect(() => {
    const resize = () => fitText(textRefs.current, options);
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(watchRef.current);
    return () => observer.disconnect();
  }, deps); // eslint-disable-line react-hooks/exhaustive-deps
}

// Answer boxes for quizzes and live matches. 4 options: 2 x 2 squares. 2 options: split screen.
function QuizAnswers({ options, chosenIndex, disabled, onChoose }) {
  const gridRef = useRef(null);
  const textRefs = useRef([]);
  useFitText(gridRef, textRefs, {}, [options]);

  return (
    <div ref={gridRef} className={`live-options quiz-play-options quiz-play-options-${options.length}`}>
      {options.map((option, optionIndex) => {
        const chosen = chosenIndex === optionIndex;
        return (
          <button
            key={optionIndex}
            type="button"
            className={chosen ? "live-option live-option-chosen live-option-mine quiz-play-option" : "live-option quiz-play-option"}
            aria-pressed={chosen}
            disabled={disabled}
            onClick={() => onChoose(optionIndex)}
            style={{ animationDelay: `${optionIndex * 60}ms` }}
          >
            <span ref={(element) => { textRefs.current[optionIndex] = element; }} className="quiz-play-option-text">
              {option}
            </span>
          </button>
        );
      })}
    </div>
  );
}

export default QuizAnswers;
