import {
  useState,
  useLayoutEffect,
  useEffect,
  useRef,
  useMemo,
} from "react";
import {
  computeStepWindow,
  StepAnimator,
  type StepperProps,
  type StepProps,
  type AnimatingStep,
} from "@/lib/stepper";
import "@/ui/stepper.css";

// --- Internal hooks ---

function useStepWindow(
  count: number,
  active: number,
  maxVisible: number | undefined,
  orientation: "horizontal" | "vertical",
) {
  return useMemo(
    () => computeStepWindow(count, active, maxVisible, orientation),
    [count, active, maxVisible, orientation],
  );
}

function useAnimatingSteps(
  count: number,
  _duration: number,
): AnimatingStep[] {
  const animatorRef = useRef<StepAnimator | null>(null);
  if (animatorRef.current === null) {
    animatorRef.current = new StepAnimator(count);
  }
  const animator = animatorRef.current;

  const [steps, setSteps] = useState<AnimatingStep[]>(() => animator.getSteps());

  useLayoutEffect(() => {
    animator.reconcile(count);
    setSteps(animator.getSteps());
  }, [count, animator]);

  const hasEntering = steps.some((s) => s.phase === "entering");
  useEffect(() => {
    if (!hasEntering) return;
    let raf1: number;
    let raf2: number;
    raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => {
        animator.promoteEntering();
        setSteps(animator.getSteps());
      });
    });
    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
    };
  }, [hasEntering, animator]);

  const exitingCount = steps.filter((s) => s.phase === "exiting").length;
  useEffect(() => {
    if (exitingCount === 0) return;
    const timer = setTimeout(() => {
      animator.removeExiting();
      setSteps(animator.getSteps());
    }, 300);
    return () => clearTimeout(timer);
  }, [exitingCount, animator]);

  return steps;
}

// --- Step ---

function Step({
  index,
  isActive,
  phase,
  transitionDuration,
  filling,
  fillDuration,
  onClick,
}: StepProps): React.ReactElement {
  const classNames = [
    "pasito-step",
    isActive && "pasito-step-active",
    isActive && filling && "pasito-step-filling",
    phase === "entering" && "pasito-entering",
    phase === "exiting" && "pasito-exiting",
  ]
    .filter(Boolean)
    .join(" ");

  const style: React.CSSProperties = {
    "--pill-duration": `${transitionDuration}ms`,
  } as React.CSSProperties;

  if (isActive && filling && fillDuration) {
    (style as Record<string, string>)["--pill-fill-duration"] = `${fillDuration}ms`;
  }

  return (
    <button
      className={classNames}
      style={style}
      onClick={onClick}
      role="tab"
      aria-selected={isActive}
      aria-label={`Step ${index + 1}`}
      tabIndex={isActive ? 0 : -1}
    />
  );
}

// --- Stepper ---

function Stepper({
  count,
  active,
  onStepClick,
  orientation = "horizontal",
  maxVisible,
  transitionDuration = 500,
  easing,
  className,
  filling,
  fillDuration,
}: StepperProps): React.ReactElement {
  const { transformValue, containerSize } = useStepWindow(
    count,
    active,
    maxVisible,
    orientation,
  );

  const animatingSteps = useAnimatingSteps(count, transitionDuration);

  const containerClass = [
    "pasito-container",
    orientation === "vertical" && "pasito-vertical",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  const sizeStyle: React.CSSProperties = {};
  if (containerSize != null) {
    if (orientation === "vertical") {
      sizeStyle.height = containerSize;
    } else {
      sizeStyle.width = containerSize;
    }
  }

  return (
    <div
      className={containerClass}
      role="tablist"
      aria-label="Progress steps"
      style={{
        "--pill-duration": `${transitionDuration}ms`,
        ...(easing && { "--pill-easing": easing }),
        ...sizeStyle,
      } as React.CSSProperties}
    >
      <div
        className="pasito-track"
        style={{ transform: transformValue }}
      >
        {animatingSteps.map((step) => (
          <Step
            key={step.key}
            index={step.index}
            isActive={step.index === active}
            phase={step.phase}
            transitionDuration={transitionDuration}
            filling={step.index === active && filling}
            fillDuration={fillDuration}
            onClick={onStepClick ? () => onStepClick(step.index) : undefined}
          />
        ))}
      </div>
    </div>
  );
}

export { Stepper };
export type { StepperProps };
