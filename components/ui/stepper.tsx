'use client';

import { cn } from '@/lib/utils';

interface StepperProps {
  currentStep: number;
  steps: string[];
}

export function Stepper({ currentStep, steps }: StepperProps) {
  return (
    <div className="flex items-center justify-between">
      {steps.map((step, index) => (
        <div key={step} className="flex items-center">
          <div className={cn(
            "w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium",
            index + 1 < currentStep && "bg-primary text-primary-foreground",
            index + 1 === currentStep && "bg-primary text-primary-foreground",
            index + 1 > currentStep && "bg-muted text-muted-foreground"
          )}>
            {index + 1}
          </div>
          <span className={cn(
            "mx-2 text-sm",
            index + 1 <= currentStep ? "text-foreground" : "text-muted-foreground"
          )}>
            {step}
          </span>
          {index < steps.length - 1 && <div className="flex-1 h-px bg-border mx-2" />}
        </div>
      ))}
    </div>
  );
}
