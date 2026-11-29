import React from 'react';
import { X, Building2, Navigation, Beaker, User, Cpu } from 'lucide-react';
import { SearchResultItem } from '../../core/search';

interface BlockInspectionSheetProps {
  buildingName: string;
  properties: any;
  destinations: SearchResultItem[];
  onClose: () => void;
  onNavigateTo: (item: SearchResultItem) => void;
  onAddLocation: (item: SearchResultItem) => void;
}

export const BlockInspectionSheet: React.FC<BlockInspectionSheetProps> = ({
  buildingName,
  properties,
  destinations,
  onClose,
  onNavigateTo,
  onAddLocation,
}) => {
  const levels = properties?.levels || properties?.['building:levels'] || 4;

  const getIcon = (cat: SearchResultItem['category']) => {
    if (cat === 'faculty') return <User className="w-3.5 h-3.5 text-emerald-400" />;
    if (cat === 'equipment') return <Cpu className="w-3.5 h-3.5 text-amber-400" />;
    return <Beaker className="w-3.5 h-3.5 text-purple-400" />;
  };

  return (
    <div className="bg-[#0b1324]/95 backdrop-blur-xl border border-slate-700/80 rounded-3xl shadow-2xl p-4 sm:p-5 flex flex-col gap-3 max-w-md w-full max-h-[70vh] text-slate-100">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="p-2.5 rounded-2xl bg-indigo-500/15 text-indigo-400">
            <Building2 className="w-5 h-5" />
          </div>
          <div>
            <div className="font-bold text-slate-100 text-base">{buildingName}</div>
            <div className="text-xs text-slate-400 flex items-center gap-1.5">
              <span>{levels} Stories</span> • <span>{destinations.length} Verified Labs, Faculty & Equipment</span>
            </div>
          </div>
        </div>
        <button
          onClick={onClose}
          className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mt-1">
        Laboratories, Faculty & Equipment
      </div>

      <div className="overflow-y-auto flex-1 divide-y divide-slate-800/60 pr-1">
        {destinations.length === 0 ? (
          <div className="py-6 text-center text-xs text-slate-400">
            No verified labs, faculty cabins, or equipment recorded in this block yet.
          </div>
        ) : (
          destinations.map((item) => (
            <div key={item.id} className="py-2.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="p-1.5 rounded-lg bg-slate-800">{getIcon(item.category)}</div>
                <div className="min-w-0">
                  <div className="font-bold text-xs text-slate-100 truncate">{item.title}</div>
                  <div className="text-[11px] text-slate-400 truncate">
                    {item.subtitle}
                    {typeof item.floor === 'number' ? ` • Floor ${item.floor}` : ''}
                  </div>
                </div>
              </div>
              {item.status === 'verified' ? (
                <button
                  onClick={() => onNavigateTo(item)}
                  className="p-1.5 rounded-lg bg-amber-500 text-slate-950 hover:bg-amber-400 transition-colors cursor-pointer"
                  title="Navigate here"
                >
                  <Navigation className="w-3.5 h-3.5" />
                </button>
              ) : (
                <button
                  onClick={() => onAddLocation(item)}
                  className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-teal-500/15 text-teal-300 border border-teal-500/30 cursor-pointer"
                >
                  Add
                </button>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
};
