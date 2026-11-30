import React from 'react';
import { Sparkles, CheckCircle2 } from 'lucide-react';

export interface LoadingTaskStatus {
  mapOverview: boolean;
  academicBlocks: boolean;
  navigationGraph: boolean;
  facultyDirectory: boolean;
  roomDetails: boolean;
}

interface CampusEngineLoadingProps {
  status?: LoadingTaskStatus;
}

export const CampusEngineLoading: React.FC<CampusEngineLoadingProps> = ({ status }) => {
  const steps = [
    { label: 'Campus Map & Roads', key: 'mapOverview' as const },
    { label: 'Academic & Hostel Blocks', key: 'academicBlocks' as const },
    { label: 'Pedestrian Navigation Graph', key: 'navigationGraph' as const },
    { label: 'Faculty Directory & Cabins', key: 'facultyDirectory' as const },
    { label: 'Classrooms & Research Labs', key: 'roomDetails' as const },
  ];

  // Derive active step and progress directly from real task status milestones
  let activeStepIndex = 0;
  if (status) {
    for (let i = 0; i < steps.length; i++) {
      if (status[steps[i].key]) {
        activeStepIndex = i + 1 < steps.length ? i + 1 : steps.length - 1;
      } else {
        activeStepIndex = i;
        break;
      }
    }
  }

  const isCoreReady = status ? (status.mapOverview && status.academicBlocks && status.navigationGraph) : false;
  const currentTask = steps[activeStepIndex];

  return (
    <div className="w-full h-full flex flex-col items-center justify-center bg-[#040810] text-slate-200 select-none">
      {/* Golden Glowing Spinner */}
      <div className="relative mb-5 flex items-center justify-center">
        <div className="w-12 h-12 rounded-full border-2 border-amber-500/15" />
        <div className={`absolute inset-0 w-12 h-12 rounded-full border-2 border-transparent ${
          isCoreReady ? 'border-t-teal-400 border-r-teal-300' : 'border-t-amber-500 border-r-amber-400'
        } animate-spin`} />
        {isCoreReady ? (
          <CheckCircle2 className="w-5 h-5 text-teal-400 absolute animate-pulse" />
        ) : (
          <Sparkles className="w-4 h-4 text-amber-400/80 absolute animate-pulse" />
        )}
      </div>

      {/* Main Dynamic Status Line reflecting actual milestone */}
      <div className="flex items-center gap-2 mb-2 transition-all duration-300">
        <span className="text-sm sm:text-base font-semibold tracking-wide text-slate-100">
          {isCoreReady ? '3D Campus Ready' : `Loading ${currentTask.label}...`}
        </span>
      </div>

      {/* Real Milestone Progress Trail */}
      <div className="flex items-center gap-1.5 mt-2">
        {steps.map((st, idx) => {
          const isDone = status ? Boolean(status[st.key]) : false;
          const isCurrent = idx === activeStepIndex && !isDone;
          return (
            <div
              key={st.key}
              className={`h-1.5 rounded-full transition-all duration-300 ${
                isDone
                  ? 'w-6 bg-teal-400'
                  : isCurrent
                  ? 'w-8 bg-amber-400 animate-pulse'
                  : 'w-2 bg-slate-700/60'
              }`}
              title={`${st.label}: ${isDone ? 'Complete' : isCurrent ? 'In Progress' : 'Pending'}`}
            />
          );
        })}
      </div>
    </div>
  );
};
