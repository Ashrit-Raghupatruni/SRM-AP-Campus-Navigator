import React, { useState } from 'react';
import {
  Search,
  X,
  User,
  Beaker,
  Cpu,
  Navigation,
  MapPinPlus,
  Clock,
  CheckCircle2,
  AlertCircle,
  History,
} from 'lucide-react';
import { CampusSearchIndex, SearchResultItem } from '../../core/search';

export type SearchCategory = 'all' | 'faculty' | 'lab' | 'equipment' | 'block';

export interface BlockSearchItem {
  id: string;
  name: string;
  lat: number;
  lng: number;
}

interface SearchModalProps {
  isOpen: boolean;
  initialCategory?: SearchCategory;
  blocks?: BlockSearchItem[];
  isBlocksLoading?: boolean;
  onClose: () => void;
  onSearch: (query: string, category: SearchCategory) => SearchResultItem[];
  onNavigateTo: (item: SearchResultItem) => void;
  onSelectBlock?: (block: BlockSearchItem) => void;
  onAddLocation: (item: SearchResultItem) => void;
  onAddNewDestination?: () => void;
}

export const SearchModal: React.FC<SearchModalProps> = ({
  isOpen,
  initialCategory = 'all',
  blocks = [],
  isBlocksLoading = false,
  onClose,
  onSearch,
  onNavigateTo,
  onSelectBlock,
  onAddLocation,
  onAddNewDestination,
}) => {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<SearchCategory>(initialCategory);

  React.useEffect(() => {
    if (isOpen) {
      setCategory(initialCategory);
    }
  }, [isOpen, initialCategory]);

  if (!isOpen) return null;

  const results = onSearch(query, category);
  const recent = !query.trim() && category === 'all' ? CampusSearchIndex.getRecentDestinations() : [];

  const getIcon = (cat: SearchResultItem['category']) => {
    switch (cat) {
      case 'faculty':
        return <User className="w-4 h-4 text-emerald-400" />;
      case 'lab':
        return <Beaker className="w-4 h-4 text-purple-400" />;
      case 'equipment':
        return <Cpu className="w-4 h-4 text-amber-400" />;
    }
  };

  const renderStatusBadge = (status: SearchResultItem['status']) => {
    if (status === 'verified') {
      return (
        <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
          <CheckCircle2 className="w-3 h-3" />
          Verified
        </span>
      );
    }
    if (status === 'pending') {
      return (
        <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-400 border border-amber-500/30">
          <Clock className="w-3 h-3" />
          Pending Review
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-800 text-slate-400 border border-slate-700">
        <AlertCircle className="w-3 h-3" />
        Location unavailable
      </span>
    );
  };

  const renderItemRow = (item: SearchResultItem) => {
    const canNavigate =
      item.status === 'verified' &&
      (typeof item.lat === 'number' && typeof item.lng === 'number' || Boolean(item.parentLabId));

    return (
      <div
        key={item.id}
        className="p-3.5 rounded-2xl hover:bg-slate-800/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors border border-transparent hover:border-slate-700/60"
      >
        <div className="flex items-start gap-3 min-w-0">
          <div className="p-2.5 rounded-xl bg-slate-800/90 border border-slate-700/60 mt-0.5">
            {getIcon(item.category)}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-bold text-sm text-slate-100 truncate">{item.title}</span>
              {renderStatusBadge(item.status)}
            </div>
            <div className="text-xs text-slate-400 truncate mt-0.5">{item.subtitle}</div>
            {item.status === 'missing' && (
              <div className="text-[11px] text-slate-500 mt-1">
                Location details not added yet. Help fellow students by pinning this location.
              </div>
            )}
            {item.status === 'pending' && (
              <div className="text-[11px] text-amber-400/80 mt-1">
                Submitted location is under review and will be navigable once verified.
              </div>
            )}
            {item.directionsNote && item.status === 'verified' && (
              <div className="text-[11px] text-teal-400/90 mt-1 truncate">
                {item.directionsNote}
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 flex-shrink-0 self-end sm:self-center">
          {item.floor !== undefined && item.status === 'verified' && (
            <span className="text-[11px] font-semibold px-2 py-1 rounded-lg bg-teal-950/70 text-teal-400 border border-teal-800/70">
              {item.floor === 0 ? 'GF' : `L${item.floor}`}
            </span>
          )}

          {canNavigate ? (
            <button
              onClick={() => {
                CampusSearchIndex.recordRecentDestination(item);
                onNavigateTo(item);
                onClose();
              }}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs shadow-lg transition-all cursor-pointer"
            >
              <Navigation className="w-3.5 h-3.5" />
              <span>Navigate</span>
            </button>
          ) : (
            <button
              onClick={() => {
                onClose();
                onAddLocation(item);
              }}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-teal-500/15 hover:bg-teal-500/25 text-teal-300 border border-teal-500/40 font-bold text-xs transition-all cursor-pointer"
            >
              <MapPinPlus className="w-3.5 h-3.5" />
              <span>Add location details</span>
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-start justify-center p-4 sm:pt-16">
      <div className="bg-[#0b1324] border border-slate-700/80 rounded-3xl shadow-2xl w-full max-w-2xl overflow-hidden flex flex-col max-h-[85vh] text-slate-100">
        {/* Search Input Bar */}
        <div className="p-4 border-b border-slate-800 flex items-center gap-3 shrink-0">
          <Search className="w-5 h-5 text-amber-400" />
          <input
            type="text"
            placeholder="Where do you want to go?"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoFocus
            className="w-full bg-transparent text-slate-100 text-base outline-none placeholder:text-slate-500 font-medium"
          />
          {query && (
            <button onClick={() => setQuery('')} className="p-1 text-slate-400 hover:text-slate-200">
              <X className="w-4 h-4" />
            </button>
          )}
          <button
            onClick={onClose}
            className="text-xs font-semibold px-2.5 py-1.5 rounded-xl bg-slate-800 text-slate-400 hover:text-slate-200 cursor-pointer"
          >
            ESC
          </button>
        </div>

        {/* Category Filter Pills (Commented out All Destinations / Labs / Equipment)
        <div className="px-4 py-2.5 bg-slate-950/50 border-b border-slate-800 flex items-center gap-2 overflow-x-auto shrink-0">
          {(
            [
              // { id: 'all', label: 'All Destinations' },
              { id: 'faculty', label: 'Faculty' },
              // { id: 'lab', label: 'Laboratories' },
              // { id: 'equipment', label: 'Equipment' },
            ] as const
          ).map((cat) => (
            <button
              key={cat.id}
              onClick={() => setCategory(cat.id)}
              className={`text-xs font-bold px-3.5 py-1.5 rounded-xl transition-all cursor-pointer whitespace-nowrap ${
                category === cat.id
                  ? 'bg-amber-500 text-slate-950 shadow-sm'
                  : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
        */}

        {/* Results List */}
        <div className="overflow-y-auto flex-1 min-h-0 divide-y divide-slate-800/60 p-2.5">
          {category === 'block' ? (
            isBlocksLoading ? (
              <div className="space-y-2 p-2">
                {Array.from({ length: 6 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between gap-3 rounded-xl bg-slate-800/40 px-3 py-3 animate-pulse"
                  >
                    <div className="h-4 w-44 rounded bg-slate-700/70" />
                    <div className="h-7 w-20 rounded-xl bg-slate-700/70" />
                  </div>
                ))}
              </div>
            ) : (() => {
              const filteredBlocks = blocks.filter(
                (b) => !query.trim() || b.name.toLowerCase().includes(query.toLowerCase())
              );
              if (filteredBlocks.length === 0) {
                return (
                  <div className="text-center py-12 text-slate-400 text-sm">
                    No matching blocks found for "{query}".
                  </div>
                );
              }
              return filteredBlocks.map((b) => (
                <div
                  key={b.id}
                  onClick={() => {
                    onSelectBlock?.(b);
                    onClose();
                  }}
                  className="flex items-center justify-between gap-3 px-3 py-3 rounded-xl hover:bg-slate-800/70 cursor-pointer transition"
                >
                  <span className="text-sm font-semibold text-white">{b.name}</span>
                  <button
                    type="button"
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold"
                  >
                    <Navigation className="w-3.5 h-3.5" />
                    <span>Navigate</span>
                  </button>
                </div>
              ));
            })()
          ) : (
            <>
              {recent.filter((r) => r.category === 'faculty').length > 0 && (
                <div className="mb-2 pb-2">
                  <div className="flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    <History className="w-3.5 h-3.5 text-amber-400" />
                    <span>Recent Faculty</span>
                  </div>
                  {recent.filter((r) => r.category === 'faculty').map(renderItemRow)}
                </div>
              )}

              {results.filter((r) => r.category === 'faculty').length === 0 ? (
                <div className="text-center py-12 text-slate-400 text-sm">
                  No matching faculty found for "{query}".
                </div>
              ) : (
                results.filter((r) => r.category === 'faculty').map(renderItemRow)
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
