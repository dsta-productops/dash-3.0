// @ts-nocheck
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import { tourSteps, TourStep } from './tourSteps';
import { Button } from '@/components/ui/button';
import { X, ChevronLeft, ChevronRight } from 'lucide-react';
import { DotLottie } from '@lottiefiles/dotlottie-web';
import { cn } from '@/lib/utils';
import { useIsMobile } from '@/hooks/use-mobile';

interface GuidedTourProps {
  onComplete: () => void;
}

interface TargetRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

const PADDING = 8;

const GuidedTour: React.FC<GuidedTourProps> = ({ onComplete }) => {
  const isMobile = useIsMobile();
  const [currentStep, setCurrentStep] = useState(0);
  const [targetRect, setTargetRect] = useState<TargetRect | null>(null);
  const [visible, setVisible] = useState(true);
  const [fallbackRect, setFallbackRect] = useState<TargetRect | null>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);
  const lockedTooltipStyleRef = useRef<React.CSSProperties | null>(null);
  const lockedRectRef = useRef<TargetRect | null>(null);
  const prevRectRef = useRef<TargetRect | null>(null);
  const computedTooltipStyleRef = useRef<React.CSSProperties | null>(null);
  const [transitionOrigin, setTransitionOrigin] = useState<React.CSSProperties | null>(null);

  const activeSteps = tourSteps;

  const step = activeSteps[currentStep];
  const isModal = !step?.target;
  const isFirst = currentStep === 0;
  const isLast = currentStep === activeSteps.length - 1;

  // Responsive tooltip width
  const tooltipWidth = isMobile ? Math.min(340, window.innerWidth - 32) : 380;

  // Steps where the target renders asynchronously
  const isAsyncStep = step?.id === 'help-centre' || step?.id === 'ai-chat';

  const prevTooltipStyleRef = useRef<React.CSSProperties | null>(null);

  useEffect(() => {
    prevTooltipStyleRef.current = lockedTooltipStyleRef.current || computedTooltipStyleRef.current;
    prevRectRef.current = targetRect || fallbackRect || prevRectRef.current;
    lockedTooltipStyleRef.current = null;
    lockedRectRef.current = null;

    if (prevTooltipStyleRef.current) {
      setTransitionOrigin(prevTooltipStyleRef.current);
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          setTransitionOrigin(null);
        });
      });
    }
  }, [currentStep]);

  const updateTargetRect = useCallback(() => {
    if (!step?.target) {
      setTargetRect(null);
      return;
    }
    const el = document.querySelector(`[data-tour="${step.target}"]`);
    if (el) {
      const rect = el.getBoundingClientRect();
      setTargetRect({
        top: rect.top - PADDING,
        left: rect.left - PADDING,
        width: rect.width + PADDING * 2,
        height: rect.height + PADDING * 2,
      });
    } else {
      setTargetRect(null);
    }
  }, [step?.target]);

  useEffect(() => {
    updateTargetRect();
    window.addEventListener('resize', updateTargetRect);
    window.addEventListener('scroll', updateTargetRect, true);
    return () => {
      window.removeEventListener('resize', updateTargetRect);
      window.removeEventListener('scroll', updateTargetRect, true);
    };
  }, [updateTargetRect]);

  useEffect(() => {
    step?.onEnter?.();
    return () => {
      step?.onExit?.();
    };
  }, [currentStep]);

  useEffect(() => {
    const stepFallbackRect = step?.fallbackRect;

    if (!step?.target || !stepFallbackRect) {
      setFallbackRect(null);
      return;
    }

    setFallbackRect({
      top: stepFallbackRect.top,
      left: stepFallbackRect.left,
      width: stepFallbackRect.width,
      height: stepFallbackRect.height,
    });
  }, [currentStep, step?.target]);

  // Scroll target into view
  useEffect(() => {
    if (step?.target) {
      const delay = step.onEnter ? 100 : 0;
      let attempts = 0;
      const maxAttempts = 20;
      const poll = () => {
        const el = document.querySelector(`[data-tour="${step.target}"]`);
        if (el) {
          if (step.id !== 'help-centre') {
            el.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }
          setTimeout(updateTargetRect, 200);
        } else if (attempts < maxAttempts) {
          attempts++;
          setTimeout(poll, 150);
        }
      };
      const timer = setTimeout(poll, delay);
      return () => clearTimeout(timer);
    }
  }, [step?.target, updateTargetRect, currentStep]);

  const handleNext = () => {
    if (step?.id === 'help-centre') {
      setTargetRect(null);
      setFallbackRect(null);
      step.onExit?.();
    }

    if (isLast) {
      onComplete();
      // Scroll homepage to top after tour completion (delayed to run after overlay unmounts)
      setTimeout(() => {
        const mainEl = document.querySelector('main');
        if (mainEl) mainEl.scrollTo({ top: 0, behavior: 'smooth' });
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }, 100);
    } else {
      setCurrentStep((s) => s + 1);
    }
  };

  const handleBack = () => {
    if (!isFirst) setCurrentStep((s) => s - 1);
  };

  const handleSkip = () => {
    step?.onExit?.();
    onComplete();
  };

  if (!visible || !step) return null;

  const rawEffectiveRect = targetRect || fallbackRect;

  const effectiveRect = isAsyncStep
    ? (targetRect || prevRectRef.current)
    : rawEffectiveRect;

  const tooltipRect = isAsyncStep
    ? (lockedRectRef.current || rawEffectiveRect)
    : rawEffectiveRect;

  if (isAsyncStep && targetRect && !lockedRectRef.current) {
    lockedRectRef.current = targetRect;
  }

  const getTooltipStyle = (): React.CSSProperties => {
    const tw = tooltipWidth;
    const margin = isMobile ? 12 : 16;

    // Modal steps: center on screen
    if (isModal) {
      const th = 300;
      return {
        position: 'fixed',
        top: window.innerHeight / 2 - th / 2,
        left: window.innerWidth / 2 - tw / 2,
      };
    }

    // For async steps, return locked position if available
    if (isAsyncStep && lockedTooltipStyleRef.current) {
      return lockedTooltipStyleRef.current;
    }

    if (!tooltipRect) {
      return {
        position: 'fixed',
        top: window.innerHeight / 2 - 150,
        left: window.innerWidth / 2 - tw / 2,
      };
    }

    // On mobile, always position below or above the target
    const mobilePos = isMobile ? 'bottom' : (step.position || 'bottom');
    const gap = 16;
    const tooltipHeight = 260;
    const clamp = (val: number, min: number, max: number) => Math.max(min, Math.min(max, val));

    switch (mobilePos) {
      case 'right':
        return {
          position: 'fixed',
          top: clamp(tooltipRect.top + tooltipRect.height / 2 - tooltipHeight / 2, margin, window.innerHeight - tooltipHeight - margin),
          left: clamp(tooltipRect.left + tooltipRect.width + gap, margin, window.innerWidth - tw - margin),
        };
      case 'left':
        return {
          position: 'fixed',
          top: clamp(tooltipRect.top + tooltipRect.height / 2 - tooltipHeight / 2, margin, window.innerHeight - tooltipHeight - margin),
          left: clamp(tooltipRect.left - gap - tw, margin, window.innerWidth - tw - margin),
        };
      case 'top': {
        const topPos = tooltipRect.top - gap - tooltipHeight;
        return {
          position: 'fixed',
          top: topPos < margin
            ? clamp(tooltipRect.top + tooltipRect.height + gap, margin, window.innerHeight - tooltipHeight - margin)
            : clamp(topPos, margin, window.innerHeight - tooltipHeight - margin),
          left: clamp(tooltipRect.left + tooltipRect.width / 2 - tw / 2, margin, window.innerWidth - tw - margin),
        };
      }
      case 'bottom':
      default: {
        const bottomPos = tooltipRect.top + tooltipRect.height + gap;
        return {
          position: 'fixed',
          top: (step.offsetY || 0) + (bottomPos + tooltipHeight > window.innerHeight - margin
            ? clamp(tooltipRect.top - gap - tooltipHeight, margin, window.innerHeight - tooltipHeight - margin)
            : bottomPos),
          left: clamp(tooltipRect.left + tooltipRect.width / 2 - tw / 2, margin, window.innerWidth - tw - margin),
        };
      }
    }
  };

  const computedTooltipStyle = getTooltipStyle();
  computedTooltipStyleRef.current = computedTooltipStyle;
  if (isAsyncStep && effectiveRect && !lockedTooltipStyleRef.current) {
    lockedTooltipStyleRef.current = computedTooltipStyle;
  }
  const resolvedTooltipStyle = isAsyncStep && lockedTooltipStyleRef.current
    ? lockedTooltipStyleRef.current
    : computedTooltipStyle;
  const finalTooltipStyle = transitionOrigin || resolvedTooltipStyle;

  const spotlightRect = effectiveRect || {
    top: window.innerHeight / 2,
    left: window.innerWidth / 2,
    width: 0,
    height: 0,
  };
  const overlayStyle: React.CSSProperties = {
    position: 'fixed',
    top: spotlightRect.top,
    left: spotlightRect.left,
    width: spotlightRect.width,
    height: spotlightRect.height,
    borderRadius: effectiveRect ? '12px' : '0px',
    boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.55)',
    zIndex: 9998,
    pointerEvents: 'none',
    transition: 'all 0.3s ease-in-out',
  };

  return createPortal(
    <>
      {/* Click blocker */}
      <div
        className="fixed inset-0"
        style={{ zIndex: 9997 }}
        onClick={(e) => e.stopPropagation()}
      />

      {/* Overlay / spotlight */}
      <div style={overlayStyle} />

      {/* Tooltip */}
      <div
        data-guided-tour-tooltip="true"
        style={{ ...finalTooltipStyle, zIndex: 9999, transition: 'top 0.3s ease-in-out, left 0.3s ease-in-out' }}
      >
        <div
          ref={tooltipRef}
          className={cn(
            'bg-white rounded-2xl shadow-2xl border border-border p-5 sm:p-6',
            'animate-fade-in'
          )}
          style={{ width: tooltipWidth, maxWidth: 'calc(100vw - 24px)' }}
        >
          {/* Close button */}
          <button
            onClick={handleSkip}
            className="absolute top-3 right-3 p-1 rounded-full hover:bg-muted transition-colors"
          >
            <X className="h-4 w-4 text-muted-foreground" />
          </button>

          {/* Lottie animation for modal steps */}
          {isModal && (
            <div className="flex justify-center mb-4">
              <canvas
                className="w-24 h-24 sm:w-28 sm:h-28"
                ref={(canvas) => {
                  if (canvas && !canvas.dataset.lottieInit) {
                    canvas.dataset.lottieInit = 'true';
                    new DotLottie({
                      autoplay: true,
                      loop: true,
                      canvas,
                      src: 'https://lottie.host/74fda10f-6dce-4cc5-bf6d-0879f8fa9b2f/wLa24LdLEg.lottie'
                    });
                  }
                }}
              />
            </div>
          )}

          <h3 className={cn(
            'font-semibold text-foreground mb-2',
            isModal ? 'text-lg sm:text-xl text-center' : 'text-base sm:text-lg'
          )}>
            {step.title}
          </h3>
          <p className={cn(
            'text-xs sm:text-sm text-muted-foreground leading-relaxed mb-4 sm:mb-5',
            isModal && 'text-center'
          )}>
            {step.description}
          </p>

          {/* Step indicator + buttons */}
          <div className="flex items-center justify-between">
            {/* Step dots */}
            <div className="flex gap-1 sm:gap-1.5">
              {activeSteps.map((_, i) => (
                <div
                  key={i}
                  className={cn(
                    'h-1.5 rounded-full transition-all duration-200',
                    i === currentStep
                      ? 'w-3 sm:w-4 bg-primary'
                      : i < currentStep
                      ? 'w-1.5 bg-primary/40'
                      : 'w-1.5 bg-muted-foreground/20'
                  )}
                />
              ))}
            </div>

            {/* Buttons */}
            <div className="flex gap-1.5 sm:gap-2">
              {!isFirst && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleBack}
                  className="gap-1 text-xs sm:text-sm px-2 sm:px-3"
                >
                  <ChevronLeft className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                  Back
                </Button>
              )}
              {isFirst && !isLast && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleSkip}
                  className="text-xs sm:text-sm px-2 sm:px-3"
                >
                  Skip
                </Button>
              )}
              <Button
                size="sm"
                onClick={handleNext}
                className="gap-1 text-xs sm:text-sm px-2 sm:px-3"
              >
                {isLast ? 'Get Started' : 'Next'}
                {!isLast && <ChevronRight className="h-3 w-3 sm:h-3.5 sm:w-3.5" />}
              </Button>
            </div>
          </div>
        </div>
      </div>
    </>,
    document.body
  );
};

export default GuidedTour;
