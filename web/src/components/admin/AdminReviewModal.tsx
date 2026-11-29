import React, { useState, useEffect } from 'react';
import { X, CheckCircle2, XCircle, Clock, Shield, MapPin, Loader2, ExternalLink } from 'lucide-react';
import { CampusApiClient } from '../../core/api';

interface AdminReviewModalProps {
  isOpen: boolean;
  missingCount: number;
  onClose: () => void;
  onReviewed: () => void;
}

export const AdminReviewModal: React.FC<AdminReviewModalProps> = ({
  isOpen,
  missingCount,
  onClose,
  onReviewed,
}) => {
  const [contributions, setContributions] = useState<any[]>([]);
  const [filter, setFilter] = useState<'pending' | 'all'>('pending');
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [photoUrls, setPhotoUrls] = useState<Record<string, string>>({});

  const loadList = async () => {
    setLoading(true);
    try {
      const list = await CampusApiClient.fetchAdminContributions(filter === 'pending' ? 'pending' : undefined);
      setContributions(list);
      // Fetch signed read URLs for any attached Neon Object Storage photos
      const entries = await Promise.all(
        list
          .filter((c) => c.photo_key)
          .map(async (c) => {
            const url = await CampusApiClient.getPhotoReadUrl(c.photo_key);
            return [c.id, url] as const;
          })
      );
      const map: Record<string, string> = {};
      for (const [id, url] of entries) {
        if (url) map[id] = url;
      }
      setPhotoUrls(map);
    } catch (err) {
      console.error('Failed to load admin contributions:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      loadList();
    }
  }, [isOpen, filter]);

  if (!isOpen) return null;

  const handleReview = async (id: string, action: 'approve' | 'reject') => {
    setBusyId(id);
    try {
      await CampusApiClient.reviewContribution(id, action, 'campus_admin');
      await loadList();
      onReviewed();
    } catch (err) {
      console.error('Review failed:', err);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-[#0b1324] border border-slate-700/80 rounded-3xl shadow-2xl w-full max-w-2xl overflow-hidden flex flex-col max-h-[88vh] text-slate-100">
        {/* Header */}
        <div className="p-5 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-amber-500/15 text-amber-400">
              <Shield className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-white">Campus Location Verification Queue</h2>
              <p className="text-xs text-slate-400">
                {missingCount} destinations still need verified locations
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Filter Bar */}
        <div className="px-5 py-2.5 bg-slate-950/50 border-b border-slate-800 flex items-center gap-2">
          <button
            onClick={() => setFilter('pending')}
            className={`text-xs font-bold px-3 py-1.5 rounded-xl cursor-pointer ${
              filter === 'pending' ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-300'
            }`}
          >
            Pending Review
          </button>
          <button
            onClick={() => setFilter('all')}
            className={`text-xs font-bold px-3 py-1.5 rounded-xl cursor-pointer ${
              filter === 'all' ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-300'
            }`}
          >
            All History
          </button>
        </div>

        {/* Contributions List */}
        <div className="p-4 overflow-y-auto flex-1 space-y-3">
          {loading ? (
            <div className="py-12 flex items-center justify-center gap-2 text-slate-400 text-xs">
              <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
              <span>Loading submissions from Neon Postgres...</span>
            </div>
          ) : contributions.length === 0 ? (
            <div className="py-12 text-center text-slate-400 text-sm">
              No {filter === 'pending' ? 'pending' : ''} submissions found.
            </div>
          ) : (
            contributions.map((c) => {
              const loc = c.proposed_location || {};
              return (
                <div
                  key={c.id}
                  className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 flex flex-col gap-2.5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm text-white">{c.destination_name}</span>
                        <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-slate-800 text-teal-400">
                          {c.destination_type}
                        </span>
                        {c.status === 'pending' ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-400">
                            <Clock className="w-3 h-3" /> Pending
                          </span>
                        ) : c.status === 'approved' ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400">
                            <CheckCircle2 className="w-3 h-3" /> Approved
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-red-500/15 text-red-400">
                            <XCircle className="w-3 h-3" /> Rejected
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-300 mt-1">
                        <strong>{loc.blockName || 'Unknown Block'}</strong> •{' '}
                        {loc.floor === 0 ? 'Ground Floor' : `Floor ${loc.floor ?? '?'}`}
                        {loc.cabinNumber ? ` • Cabin/Room: ${loc.cabinNumber}` : ''}
                      </div>
                      {loc.directionsNote && (
                        <div className="text-xs text-slate-400 mt-1">"{loc.directionsNote}"</div>
                      )}
                      <div className="text-[11px] text-slate-500 mt-1 flex flex-wrap items-center gap-2">
                        <span>By: {c.submitted_by}</span>
                        <span>• Source: {c.source}</span>
                        {loc.position && (
                          <span className="inline-flex items-center gap-1 text-sky-400">
                            <MapPin className="w-3 h-3" />
                            {Number(loc.position.lat).toFixed(5)}, {Number(loc.position.lng).toFixed(5)}
                          </span>
                        )}
                      </div>
                      {photoUrls[c.id] && (
                        <a
                          href={photoUrls[c.id]}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] text-purple-400 hover:underline mt-1.5"
                        >
                          <ExternalLink className="w-3 h-3" />
                          <span>View attached verification photo</span>
                        </a>
                      )}
                    </div>

                    {c.status === 'pending' && (
                      <div className="flex items-center gap-2 flex-shrink-0">
                        <button
                          disabled={busyId === c.id}
                          onClick={() => handleReview(c.id, 'reject')}
                          className="px-3 py-1.5 rounded-xl bg-red-500/15 hover:bg-red-500/25 text-red-300 border border-red-500/30 text-xs font-bold cursor-pointer disabled:opacity-50"
                        >
                          Reject
                        </button>
                        <button
                          disabled={busyId === c.id}
                          onClick={() => handleReview(c.id, 'approve')}
                          className="px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold cursor-pointer disabled:opacity-50"
                        >
                          {busyId === c.id ? 'Saving...' : 'Approve'}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
