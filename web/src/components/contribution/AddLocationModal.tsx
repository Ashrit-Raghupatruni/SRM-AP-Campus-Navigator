import React, { useState, useEffect } from 'react';
import {
  X,
  MapPin,
  CheckCircle2,
  Loader2,
  Camera,
  Building2,
  Layers,
  MessageSquare,
  ShieldCheck,
} from 'lucide-react';
import { SearchResultItem } from '../../core/search';
import { CampusApiClient } from '../../core/api';

interface BlockOption {
  id: string;
  name: string;
  lat: number;
  lng: number;
}

interface AddLocationModalProps {
  target: SearchResultItem | null;
  blocks: BlockOption[];
  labs: SearchResultItem[];
  pinnedCoords: { lat: number; lng: number } | null;
  isPickingMapPin: boolean;
  onStartMapPin: () => void;
  onClose: () => void;
  onSubmitted: (destinationId: string) => void;
}

export const AddLocationModal: React.FC<AddLocationModalProps> = ({
  target,
  blocks,
  labs,
  pinnedCoords,
  isPickingMapPin,
  onStartMapPin,
  onClose,
  onSubmitted,
}) => {
  const [selectedBlockId, setSelectedBlockId] = useState<string>('');
  const [floor, setFloor] = useState<number>(1);
  const [cabinNumber, setCabinNumber] = useState<string>('');
  const [parentLabId, setParentLabId] = useState<string>('');
  const [directionsNote, setDirectionsNote] = useState<string>('');
  const [source, setSource] = useState<'faculty_confirmed' | 'personally_visited' | 'other_reliable'>(
    'personally_visited'
  );
  const [submittedBy, setSubmittedBy] = useState<string>('student_contributor');
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (target) {
      setSelectedBlockId(target.blockId || blocks[0]?.id || '');
      setFloor(typeof target.floor === 'number' ? target.floor : 1);
      setCabinNumber(target.cabinNumber || '');
      setParentLabId(target.parentLabId || '');
      setDirectionsNote(target.directionsNote || '');
      setPhotoFile(null);
      setError(null);
      setSuccessMsg(null);
    }
  }, [target, blocks]);

  // If user is currently clicking on the map to drop a pin, hide modal temporarily
  if (!target || isPickingMapPin) return null;

  const selectedBlock = blocks.find((b) => b.id === selectedBlockId) || blocks[0];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBlock) {
      setError('Please select a campus block.');
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      let photoKey: string | undefined;
      if (photoFile) {
        const uploaded = await CampusApiClient.uploadPhoto(photoFile);
        photoKey = uploaded.key;
      }

      const finalPosition = pinnedCoords || {
        lat: selectedBlock.lat,
        lng: selectedBlock.lng,
      };

      await CampusApiClient.submitContribution({
        destinationId: target.id,
        destinationType: target.category,
        destinationName: target.title,
        department: target.details?.department,
        designation: target.details?.designation,
        submittedBy: submittedBy.trim() || 'student_contributor',
        proposedLocation: {
          blockId: selectedBlock.id,
          blockName: selectedBlock.name,
          floor,
          cabinNumber: cabinNumber.trim() || undefined,
          parentLabId: target.category === 'equipment' && parentLabId ? parentLabId : undefined,
          position: finalPosition,
          directionsNote: directionsNote.trim() || undefined,
        },
        photoKey,
        source,
      });

      setSuccessMsg('Submitted for review! Once verified by an admin, everyone can navigate here.');
      onSubmitted(target.id);
      setTimeout(() => {
        onClose();
      }, 1400);
    } catch (err: any) {
      setError(err?.message || 'Could not submit location.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-[#0b1324] border border-slate-700/80 rounded-3xl shadow-2xl w-full max-w-lg overflow-hidden flex flex-col max-h-[90vh] text-slate-100">
        {/* Header */}
        <div className="p-5 border-b border-slate-800 flex items-start justify-between gap-3">
          <div>
            <span className="inline-block text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-400 border border-amber-500/30 mb-1.5">
              Location Not Verified
            </span>
            <h2 className="text-lg font-extrabold text-white">Add Missing Location</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              {target.title} — <span className="capitalize text-teal-400 font-semibold">{target.category}</span>
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 overflow-y-auto space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-red-500/15 border border-red-500/30 text-red-300 text-xs font-semibold">
              {error}
            </div>
          )}
          {successMsg && (
            <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-semibold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* Block & Floor */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="flex items-center gap-1.5 text-xs font-bold text-slate-300 mb-1.5">
                <Building2 className="w-3.5 h-3.5 text-amber-400" />
                <span>Campus Block</span>
              </label>
              <select
                value={selectedBlockId}
                onChange={(e) => setSelectedBlockId(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-100 outline-none focus:border-amber-500"
              >
                {blocks.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="flex items-center gap-1.5 text-xs font-bold text-slate-300 mb-1.5">
                <Layers className="w-3.5 h-3.5 text-teal-400" />
                <span>Floor</span>
              </label>
              <select
                value={floor}
                onChange={(e) => setFloor(Number(e.target.value))}
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-100 outline-none focus:border-amber-500"
              >
                {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((fl) => (
                  <option key={fl} value={fl}>
                    {fl === 0 ? 'Ground Floor (GF)' : `Floor ${fl} (L${fl})`}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Parent Lab (for equipment) */}
          {target.category === 'equipment' && (
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5">
                Laboratory it belongs to
              </label>
              <select
                value={parentLabId}
                onChange={(e) => setParentLabId(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-100 outline-none focus:border-amber-500"
              >
                <option value="">Select parent laboratory (optional)...</option>
                {labs.map((lab) => (
                  <option key={lab.id} value={lab.id}>
                    {lab.title} ({lab.block})
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Cabin / Room Identifier (Optional for Faculty) */}
          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1.5">
              Cabin / Room Identifier{' '}
              <span className="text-slate-500 font-normal">(optional if unknown)</span>
            </label>
            <input
              type="text"
              placeholder="e.g., V-204, Cabin 3B, or Bay 2"
              value={cabinNumber}
              onChange={(e) => setCabinNumber(e.target.value)}
              className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 outline-none focus:border-amber-500"
            />
          </div>

          {/* Pin Location on Map */}
          <div className="p-3 rounded-2xl bg-slate-900/90 border border-slate-800 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-amber-400" />
                <span>Building Entrance / Exact Pin</span>
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5 truncate">
                {pinnedCoords
                  ? `Pinned: ${pinnedCoords.lat.toFixed(5)}, ${pinnedCoords.lng.toFixed(5)}`
                  : selectedBlock
                  ? `Defaulting to ${selectedBlock.name} center`
                  : 'Click button to pick on map'}
              </div>
            </div>
            <button
              type="button"
              onClick={onStartMapPin}
              className="px-3 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/40 text-xs font-bold whitespace-nowrap cursor-pointer"
            >
              {pinnedCoords ? 'Repin on Map' : 'Pin on Map'}
            </button>
          </div>

          {/* Additional Directions */}
          <div>
            <label className="flex items-center gap-1.5 text-xs font-bold text-slate-300 mb-1.5">
              <MessageSquare className="w-3.5 h-3.5 text-sky-400" />
              <span>Additional Directions</span>
            </label>
            <textarea
              rows={2}
              placeholder="Example: Second floor, opposite the department office."
              value={directionsNote}
              onChange={(e) => setDirectionsNote(e.target.value)}
              className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 outline-none focus:border-amber-500 resize-none"
            />
          </div>

          {/* Optional Photo Upload -> Neon Object Storage */}
          <div>
            <label className="flex items-center gap-1.5 text-xs font-bold text-slate-300 mb-1.5">
              <Camera className="w-3.5 h-3.5 text-purple-400" />
              <span>Reference Photo (Optional — stored in Neon Object Storage)</span>
            </label>
            <input
              type="file"
              accept="image/*"
              onChange={(e) => setPhotoFile(e.target.files?.[0] || null)}
              className="w-full text-xs text-slate-400 file:mr-3 file:py-1.5 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-slate-800 file:text-slate-200 hover:file:bg-slate-700 cursor-pointer"
            />
          </div>

          {/* Source of Knowledge & Contributor */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="flex items-center gap-1.5 text-xs font-bold text-slate-300 mb-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                <span>How do you know?</span>
              </label>
              <select
                value={source}
                onChange={(e) => setSource(e.target.value as any)}
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-100 outline-none focus:border-amber-500"
              >
                <option value="personally_visited">Personally visited</option>
                <option value="faculty_confirmed">Faculty member confirmed</option>
                <option value="other_reliable">Other reliable source</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5">
                Your Name / Roll No (Optional)
              </label>
              <input
                type="text"
                value={submittedBy}
                onChange={(e) => setSubmittedBy(e.target.value)}
                placeholder="student_contributor"
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-100 outline-none focus:border-amber-500"
              />
            </div>
          </div>

          {/* Submit */}
          <div className="pt-2 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-teal-500 hover:bg-teal-400 disabled:opacity-60 text-slate-950 text-xs font-extrabold shadow-lg cursor-pointer"
            >
              {isSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{isSubmitting ? 'Submitting...' : 'Submit location for review'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
