// client/src/pages/internal/advertising/CampaignModal.jsx

import React from "react";
import Modal from "../../../components/common/Modal";

export default function CampaignModal({
  isOpen,
  onClose,
  editingCampaign,
  campaignForm,
  setCampaignForm,
  advertisers,
  allPlacements,
  onSave
}) {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      variant="admin"
      title={editingCampaign ? "Edit Advertising Campaign" : "New Advertising Campaign"}
      description="Direct-sold sponsorship flight details, contextual inventory targeting, and public disclosure labels."
      size="lg"
    >
      <form onSubmit={onSave} className="space-y-4 text-xs">
        <div>
          <label className="block text-[11px] font-medium uppercase font-mono tracking-wider text-[var(--admin-muted)] mb-1.5">
            Advertiser Partner <span className="text-[var(--admin-accent)]">*</span>
          </label>
          <select
            required
            value={campaignForm.advertiserId}
            onChange={(e) => setCampaignForm({ ...campaignForm, advertiserId: e.target.value })}
            className="w-full px-3 py-2.5 rounded-lg bg-[var(--admin-input)] border border-[var(--admin-border)] text-[var(--admin-text)] text-xs focus:outline-hidden focus:border-[var(--admin-accent)] transition"
          >
            <option value="" className="bg-[#131720] text-[var(--admin-muted)]">Select an advertiser partner...</option>
            {advertisers.map((a) => (
              <option key={a._id} value={a._id} className="bg-[#131720] text-white">
                {a.name} ({a.status})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-medium uppercase font-mono tracking-wider text-[var(--admin-muted)] mb-1.5">
            Campaign Name <span className="text-[var(--admin-accent)]">*</span>
          </label>
          <input
            type="text"
            required
            value={campaignForm.name}
            onChange={(e) => setCampaignForm({ ...campaignForm, name: e.target.value })}
            className="w-full px-3 py-2.5 rounded-lg bg-[var(--admin-input)] border border-[var(--admin-border)] text-[var(--admin-text)] placeholder-[var(--admin-muted)]/40 text-xs focus:outline-hidden focus:border-[var(--admin-accent)] transition"
            placeholder="e.g. Autumn Treks 2026 Direct Sponsorship"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-[11px] font-medium uppercase font-mono tracking-wider text-[var(--admin-muted)] mb-1.5">
              Flight Start Date <span className="text-[var(--admin-accent)]">*</span>
            </label>
            <input
              type="date"
              required
              value={campaignForm.startAt}
              onChange={(e) => setCampaignForm({ ...campaignForm, startAt: e.target.value })}
              className="w-full px-3 py-2.5 rounded-lg bg-[var(--admin-input)] border border-[var(--admin-border)] text-[var(--admin-text)] text-xs focus:outline-hidden focus:border-[var(--admin-accent)] transition"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium uppercase font-mono tracking-wider text-[var(--admin-muted)] mb-1.5">
              Flight End Date <span className="text-[var(--admin-accent)]">*</span>
            </label>
            <input
              type="date"
              required
              value={campaignForm.endAt}
              onChange={(e) => setCampaignForm({ ...campaignForm, endAt: e.target.value })}
              className="w-full px-3 py-2.5 rounded-lg bg-[var(--admin-input)] border border-[var(--admin-border)] text-[var(--admin-text)] text-xs focus:outline-hidden focus:border-[var(--admin-accent)] transition"
            />
          </div>
        </div>

        {/* Placements */}
        <div>
          <label className="block text-[11px] font-medium uppercase font-mono tracking-wider text-[var(--admin-muted)] mb-1.5">
            Eligible Inventory Placements <span className="text-[var(--admin-accent)]">*</span>
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-3 rounded-xl bg-[var(--admin-input)] border border-[var(--admin-border)]">
            {allPlacements.map((p) => {
              const isChecked = campaignForm.placements.includes(p.key);
              return (
                <label
                  key={p.key}
                  className={`flex items-center gap-2.5 p-2 rounded-lg transition cursor-pointer select-none text-xs ${
                    isChecked
                      ? "bg-[var(--admin-surface-raised)] text-[var(--admin-text)] border border-[var(--admin-border)]"
                      : "text-[var(--admin-muted)] hover:text-[var(--admin-text)] hover:bg-[#181D26]"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={isChecked}
                    onChange={(e) => {
                      if (e.target.checked) {
                        setCampaignForm({
                          ...campaignForm,
                          placements: [...campaignForm.placements, p.key]
                        });
                      } else {
                        setCampaignForm({
                          ...campaignForm,
                          placements: campaignForm.placements.filter((item) => item !== p.key)
                        });
                      }
                    }}
                    className="rounded border-[var(--admin-border)] bg-[var(--admin-control)] text-[var(--admin-accent)] focus:ring-0 w-3.5 h-3.5"
                  />
                  <span className="font-medium">{p.label}</span>
                </label>
              );
            })}
          </div>
        </div>

        {/* Contextual Category Targeting */}
        <div>
          <label className="block text-[11px] font-medium uppercase font-mono tracking-wider text-[var(--admin-muted)] mb-1.5">
            Contextual Category Targeting
          </label>
          <input
            type="text"
            value={campaignForm.targetCategories}
            onChange={(e) => setCampaignForm({ ...campaignForm, targetCategories: e.target.value })}
            className="w-full px-3 py-2.5 rounded-lg bg-[var(--admin-input)] border border-[var(--admin-border)] text-[var(--admin-text)] placeholder-[var(--admin-muted)]/40 text-xs focus:outline-hidden focus:border-[var(--admin-accent)] transition"
            placeholder="e.g. places, culture-traditions, biodiversity (comma-separated, leave blank for all)"
          />
          <span className="text-[10px] text-[var(--admin-muted)] mt-1 block">
            Leave blank to deliver across all taxonomy categories.
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-[11px] font-medium uppercase font-mono tracking-wider text-[var(--admin-muted)] mb-1.5">
              Delivery Priority (1–10)
            </label>
            <input
              type="number"
              min={1}
              max={10}
              value={campaignForm.priority}
              onChange={(e) => setCampaignForm({ ...campaignForm, priority: parseInt(e.target.value, 10) || 1 })}
              className="w-full px-3 py-2.5 rounded-lg bg-[var(--admin-input)] border border-[var(--admin-border)] text-[var(--admin-text)] text-xs focus:outline-hidden focus:border-[var(--admin-accent)] transition font-mono"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium uppercase font-mono tracking-wider text-[var(--admin-muted)] mb-1.5">
              Public Disclosure Label
            </label>
            <input
              type="text"
              value={campaignForm.disclosureLabel}
              onChange={(e) => setCampaignForm({ ...campaignForm, disclosureLabel: e.target.value })}
              className="w-full px-3 py-2.5 rounded-lg bg-[var(--admin-input)] border border-[var(--admin-border)] text-[var(--admin-text)] placeholder-[var(--admin-muted)]/40 text-xs focus:outline-hidden focus:border-[var(--admin-accent)] transition"
              placeholder="Advertisement, Sponsored Partner, Commercial Flight"
            />
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-medium uppercase font-mono tracking-wider text-[var(--admin-muted)] mb-1.5">
            Internal Flight Notes & Direct Sales Reference
          </label>
          <textarea
            rows={2}
            value={campaignForm.notes}
            onChange={(e) => setCampaignForm({ ...campaignForm, notes: e.target.value })}
            className="w-full px-3 py-2.5 rounded-lg bg-[var(--admin-input)] border border-[var(--admin-border)] text-[var(--admin-text)] placeholder-[var(--admin-muted)]/40 text-xs focus:outline-hidden focus:border-[var(--admin-accent)] transition"
            placeholder="Contract reference, billing term notes, impressions caps..."
          />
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
            {editingCampaign ? "Save Campaign" : "Create Campaign"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
