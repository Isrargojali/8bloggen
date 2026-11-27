// client/src/pages/internal/advertising/AdvertiserModal.jsx

import React from "react";
import Modal from "../../../components/common/Modal";

export default function AdvertiserModal({
  isOpen,
  onClose,
  editingAdvertiser,
  advertiserForm,
  setAdvertiserForm,
  onSave
}) {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      variant="admin"
      title={editingAdvertiser ? "Edit Advertiser Account" : "Register Advertiser Account"}
      description="Direct-sold commercial partner credentials, disclosure metadata, and contact points."
      size="md"
    >
      <form onSubmit={onSave} className="space-y-4 text-xs">
        <div>
          <label className="block text-[11px] font-medium uppercase font-mono tracking-wider text-[var(--admin-muted)] mb-1.5">
            Advertiser Name <span className="text-[var(--admin-accent)]">*</span>
          </label>
          <input
            type="text"
            required
            value={advertiserForm.name}
            onChange={(e) => setAdvertiserForm({ ...advertiserForm, name: e.target.value })}
            className="w-full px-3 py-2.5 rounded-lg bg-[var(--admin-input)] border border-[var(--admin-border)] text-[var(--admin-text)] placeholder-[var(--admin-muted)]/40 text-xs focus:outline-hidden focus:border-[var(--admin-accent)] transition"
            placeholder="e.g. Karakoram Expeditions"
          />
        </div>

        <div>
          <label className="block text-[11px] font-medium uppercase font-mono tracking-wider text-[var(--admin-muted)] mb-1.5">
            Website URL
          </label>
          <input
            type="url"
            value={advertiserForm.website}
            onChange={(e) => setAdvertiserForm({ ...advertiserForm, website: e.target.value })}
            className="w-full px-3 py-2.5 rounded-lg bg-[var(--admin-input)] border border-[var(--admin-border)] text-[var(--admin-text)] placeholder-[var(--admin-muted)]/40 text-xs focus:outline-hidden focus:border-[var(--admin-accent)] transition"
            placeholder="https://example.com"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-[11px] font-medium uppercase font-mono tracking-wider text-[var(--admin-muted)] mb-1.5">
              Contact Name
            </label>
            <input
              type="text"
              value={advertiserForm.contactName}
              onChange={(e) => setAdvertiserForm({ ...advertiserForm, contactName: e.target.value })}
              className="w-full px-3 py-2.5 rounded-lg bg-[var(--admin-input)] border border-[var(--admin-border)] text-[var(--admin-text)] placeholder-[var(--admin-muted)]/40 text-xs focus:outline-hidden focus:border-[var(--admin-accent)] transition"
              placeholder="e.g. Sarah Jenkins"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium uppercase font-mono tracking-wider text-[var(--admin-muted)] mb-1.5">
              Contact Email
            </label>
            <input
              type="email"
              value={advertiserForm.contactEmail}
              onChange={(e) => setAdvertiserForm({ ...advertiserForm, contactEmail: e.target.value })}
              className="w-full px-3 py-2.5 rounded-lg bg-[var(--admin-input)] border border-[var(--admin-border)] text-[var(--admin-text)] placeholder-[var(--admin-muted)]/40 text-xs focus:outline-hidden focus:border-[var(--admin-accent)] transition"
              placeholder="partner@example.com"
            />
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-medium uppercase font-mono tracking-wider text-[var(--admin-muted)] mb-1.5">
            Account Status
          </label>
          <select
            value={advertiserForm.status}
            onChange={(e) => setAdvertiserForm({ ...advertiserForm, status: e.target.value })}
            className="w-full px-3 py-2.5 rounded-lg bg-[var(--admin-input)] border border-[var(--admin-border)] text-[var(--admin-text)] text-xs focus:outline-hidden focus:border-[var(--admin-accent)] transition"
          >
            <option value="ACTIVE" className="bg-[#131720] text-white">ACTIVE</option>
            <option value="INACTIVE" className="bg-[#131720] text-white">INACTIVE</option>
            <option value="SUSPENDED" className="bg-[#131720] text-white">SUSPENDED</option>
          </select>
        </div>

        <div className="pt-4 flex justify-end gap-2.5 border-t border-[var(--admin-border)]">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-[var(--admin-control)] hover:bg-[#2c3342] text-[var(--admin-text)] border border-[var(--admin-border)] text-xs font-medium transition cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="px-4 py-2 rounded-lg bg-[var(--admin-accent)] hover:bg-[var(--admin-accent-hover)] text-[#0B0D14] text-xs font-semibold transition cursor-pointer shadow-sm"
          >
            {editingAdvertiser ? "Save Changes" : "Register Advertiser"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
