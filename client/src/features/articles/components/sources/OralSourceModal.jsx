// client/src/features/articles/components/sources/OralSourceModal.jsx

import React, { useState, useEffect } from "react";
import { FaUserFriends, FaTimes, FaInfoCircle } from "react-icons/fa";

const ROLE_SUGGESTIONS = [
  "Village elder",
  "Local historian",
  "Craftsperson / Master artisan",
  "Community representative",
  "Eyewitness to event",
  "Former government official",
  "Indigenous language speaker / custodian",
  "Field researcher"
];

export default function OralSourceModal({
  isOpen,
  onClose,
  onSave,
  initialData = null
}) {
  const [personName, setPersonName] = useState("");
  const [role, setRole] = useState("");
  const [interviewDate, setInterviewDate] = useState("");
  const [location, setLocation] = useState("");
  const [notes, setNotes] = useState("");
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (initialData) {
      setPersonName(initialData.personName || "");
      setRole(initialData.role || "");
      setInterviewDate(initialData.interviewDate || "");
      setLocation(initialData.location || "");
      setNotes(initialData.notes || "");
    } else {
      setPersonName("");
      setRole("");
      setInterviewDate(new Date().toISOString().split("T")[0]);
      setLocation("");
      setNotes("");
    }
    setErrors({});
  }, [initialData, isOpen]);

  if (!isOpen) return null;

  const validate = () => {
    const errs = {};
    if (!personName.trim()) {
      errs.personName = "Informant or elder's full name is required.";
    }
    if (!role.trim()) {
      errs.role = "Person's community role or historical relevance is required.";
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!validate()) return;

    onSave({
      sourceId: initialData?.sourceId || `src-oral-${Date.now()}`,
      type: "oral",
      personName: personName.trim(),
      role: role.trim(),
      interviewDate: interviewDate || null,
      location: location.trim(),
      notes: notes.trim()
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-2xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="oral-source-modal-title"
    >
      <div className="bg-white rounded-xl shadow-xl w-full max-w-lg border border-slate-200 overflow-hidden animate-in fade-in zoom-in-95 duration-150 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-4 sm:px-6 py-3.5 sm:py-4 border-b border-slate-200 bg-amber-50/50">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-amber-100 text-amber-800" aria-hidden="true">
              <FaUserFriends />
            </div>
            <div>
              <h3 id="oral-source-modal-title" className="text-base font-bold text-slate-900">
                {initialData ? "Edit Oral / Local Source" : "Add Oral / Local Source"}
              </h3>
              <p className="text-xs text-slate-500">
                Firsthand accounts, village elders, folklore custodians, and field testimonies.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg hover:bg-slate-200 cursor-pointer"
            aria-label="Close dialog"
          >
            <FaTimes />
          </button>
        </div>

        {/* Respectful notice per Part 10 */}
        <div className="mx-4 sm:mx-6 mt-4 p-3 rounded-lg bg-amber-50/70 border border-amber-200 flex items-start gap-2.5 text-xs text-amber-900">
          <FaInfoCircle className="mt-0.5 text-amber-700 shrink-0" aria-hidden="true" />
          <div>
            <span className="font-semibold">Review Requirement:</span> Oral and local sources are valued firsthand documentation and require human review before publication.
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-4 sm:p-6 pt-4 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="oral-person-name">
              Person's Full Name <span className="text-red-500">*</span>
            </label>
            <input
              id="oral-person-name"
              type="text"
              value={personName}
              onChange={(e) => setPersonName(e.target.value)}
              placeholder="e.g. Ustad Ghulam Hassan or Raja Nasir Ali"
              className={`w-full px-3 py-2 text-sm border rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500 ${
                errors.personName ? "border-red-400 bg-red-50/30" : "border-slate-300"
              }`}
              autoFocus
            />
            {errors.personName && (
              <p className="text-xs text-red-600 mt-1" role="alert">
                {errors.personName}
              </p>
            )}
          </div>

          <div>
            <div className="flex items-baseline justify-between mb-1">
              <label className="block text-xs font-semibold text-slate-700" htmlFor="oral-role">
                Community Role / Relevance <span className="text-red-500">*</span>
              </label>
              <span className="text-[11px] text-slate-400">Respectful role title</span>
            </div>
            <input
              id="oral-role"
              type="text"
              value={role}
              onChange={(e) => setRole(e.target.value)}
              placeholder="e.g. Village elder, Master Woodcarver, or Local historian"
              className={`w-full px-3 py-2 text-sm border rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500 ${
                errors.role ? "border-red-400 bg-red-50/30" : "border-slate-300"
              }`}
            />
            {errors.role && (
              <p className="text-xs text-red-600 mt-1" role="alert">
                {errors.role}
              </p>
            )}

            {/* Quick role suggestions */}
            <div className="flex flex-wrap gap-1.5 mt-2">
              {ROLE_SUGGESTIONS.map((sug) => (
                <button
                  key={sug}
                  type="button"
                  onClick={() => setRole(sug)}
                  className="px-2 py-0.5 text-[11px] rounded bg-slate-100 hover:bg-slate-200 text-slate-700 transition"
                >
                  + {sug}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="oral-interview-date">
                Interview / Recording Date
              </label>
              <input
                id="oral-interview-date"
                type="date"
                value={interviewDate}
                onChange={(e) => setInterviewDate(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="oral-location">
                Location / Valley
              </label>
              <input
                id="oral-location"
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g. Altit Village, Hunza"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="oral-notes">
              Context Notes & Testimonial Summary
            </label>
            <textarea
              id="oral-notes"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Summary of oral testimony, lineage context, or specific historical recollection documented."
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold text-white bg-amber-700 hover:bg-amber-800 rounded-lg transition shadow-xs"
            >
              {initialData ? "Update Oral Source" : "Save Oral Source"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
