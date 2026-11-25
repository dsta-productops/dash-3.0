// @ts-nocheck
import React from "react";

export const getSupportModalityNumber = (modality: string): number => {
  if (modality.includes('Strategic')) return 1;
  if (modality.includes('High')) return 2;
  if (modality.includes('Medium')) return 3;
  if (modality.includes('Low') && !modality.includes('Very')) return 4;
  if (modality.includes('Very Low')) return 5;
  return 3;
};

export const getSupportModalityTooltip = (number: number): React.ReactNode => {
  const levels: Record<number, { title: string; bullets: string[]; proto: string; system: string }> = {
    1: { title: "Strategic (Design Innovation)", bullets: ["projects in pre-AOR phase", "end-to-end experience transformation"], proto: "N.A.", system: "N.A." },
    2: { title: "High (Dedicated UX Support)", bullets: ["first-of-its-kind and/or strategic projects", "bespoke development"], proto: "once every 2 months", system: "yearly" },
    3: { title: "Medium (Design Management)", bullets: ["important projects with established patterns", "bespoke development"], proto: "once every 2 months", system: "yearly" },
    4: { title: "Low (User Interface QA)", bullets: ["exploratory development", "COTS (skinning)"], proto: "half-yearly", system: "yearly" },
    5: { title: "Very Low (Ad-hoc Support)", bullets: ["O&S (low/no UX change)", "SaaS (product evaluation)"], proto: "N.A.", system: "yearly" },
  };
  const level = levels[number];
  if (!level) return null;
  return (
    <div className="space-y-1">
      <p className="font-semibold">{level.title}</p>
      <div className="space-y-0.5 text-xs">
        {level.bullets.map((b, i) => <p key={i}>• {b}</p>)}
        <p className="underline mt-5 pt-2">Recommended min. test frequency:</p>
        <p className="pl-2">- Prototype Test: {level.proto}</p>
        <p className="pl-2">- System Test: {level.system}</p>
      </div>
    </div>
  );
};
