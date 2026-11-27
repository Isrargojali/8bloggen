// client/src/pages/internal/advertising/CreativesModal.jsx

import React from "react";
import Modal from "../../../components/common/Modal";
import { FaPlus, FaImage, FaExternalLinkAlt } from "react-icons/fa";

export default function CreativesModal({
  activeCampaignCreatives,
  onCloseList,
  creativesList,
  onOpenCreateCreative,
  showCreativeModal,
  onCloseCreateCreative,
  creativeForm,
  setCreativeForm,
  onSaveCreative
}) {
  return (
    <>
      {/* Creatives List Modal */}
      {activeCampaignCreatives && (
        <Modal
          isOpen={Boolean(activeCampaignCreatives)}
          onClose={onCloseList}
          variant="admin"
          title={`Campaign Creatives: ${activeCampaignCreatives.name}`}
          description={`Partner: ${activeCampaignCreatives.advertiserId?.name || "Advertiser"} • ${activeCampaignCreatives.placements?.join(", ") || "No placements specified"}`}
          size="lg"
          footer={
            <div className="flex justify-between w-full items-center">
              <button
                type="button"
                onClick={onOpenCreateCreative}
                className="px-3.5 py-2 rounded-lg bg-[var(--admin-accent)] hover:bg-[var(--admin-accent-hover)] text-[#0B0D14] font-semibold text-xs flex items-center gap-1.5 cursor-pointer transition shadow-sm"
              >
                <FaPlus className="text-[10px]" />
                <span>Add Creative</span>
              </button>
              <button
                type="button"
                onClick={onCloseList}
                className="px-4 py-2 rounded-lg bg-[var(--admin-control)] hover:bg-[#2c3342] text-[var(--admin-text)] border border-[var(--admin-border)] text-xs font-medium transition cursor-pointer"
              >
                Close
              </button>
            </div>
          }
        >
          <div className="space-y-3">
            {creativesList.length === 0 ? (
              <div className="p-8 text-center text-[var(--admin-muted)] text-xs border border-dashed border-[var(--admin-border)] rounded-xl space-y-1.5">
                <p className="font-medium text-[var(--admin-text)]">No active creatives attached to this flight.</p>
                <p className="text-[11px] text-[var(--admin-muted)]">
                  Campaigns require at least one active creative asset before they can be activated and served.
                </p>
              </div>
            ) : (
              creativesList.map((cr) => (
                <div
                  key={cr._id}
                  className="p-4 rounded-xl bg-[var(--admin-surface)] border border-[var(--admin-border)] hover:border-[#384052] transition flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs"
                >
                  <div className="flex items-center gap-3.5">
                    <div className="w-16 h-12 rounded-lg bg-[var(--admin-control)] border border-[var(--admin-border)] flex items-center justify-center shrink-0 overflow-hidden">
                      {cr.mediaAssetId?.url ? (
                        <img src={cr.mediaAssetId.url} alt={cr.altText || ""} className="w-full h-full object-cover" />
                      ) : (
                        <FaImage className="text-[var(--admin-muted)] text-base" />
                      )}
                    </div>
                    <div>
                      <h4 className="font-semibold text-[var(--admin-text)] text-sm">{cr.headline}</h4>
                      {cr.body && <p className="text-[var(--admin-muted)] text-xs line-clamp-1 mt-0.5">{cr.body}</p>}
                      <a
                        href={cr.destinationUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[var(--admin-accent)] text-[11px] hover:underline flex items-center gap-1 mt-1 font-mono"
                      >
                        <span>{cr.destinationUrl}</span>
                        <FaExternalLinkAlt className="text-[9px]" />
                      </a>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold font-mono uppercase tracking-wider ${
                        cr.status === "ACTIVE"
                          ? "bg-[#0F2425] text-[#3BC9A0] border border-[#3BC9A0]/30"
                          : "bg-[#181D26] text-[var(--admin-muted)] border border-[var(--admin-border)]"
                      }`}
                    >
                      {cr.status}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </Modal>
      )}

      {/* Add Creative Modal */}
      {showCreativeModal && (
        <Modal
          isOpen={showCreativeModal}
          onClose={onCloseCreateCreative}
          variant="admin"
          title="Add Ad Creative Asset"
          description="Direct copy, destination redirect URL, and reader disclosure preview."
          size="md"
        >
          <form onSubmit={onSaveCreative} className="space-y-4 text-xs">
            <div>
              <label className="block text-[11px] font-medium uppercase font-mono tracking-wider text-[var(--admin-muted)] mb-1.5">
                Headline / Primary Copy <span className="text-[var(--admin-accent)]">*</span>
              </label>
              <input
                type="text"
                required
                value={creativeForm.headline}
                onChange={(e) => setCreativeForm({ ...creativeForm, headline: e.target.value })}
                className="w-full px-3 py-2.5 rounded-lg bg-[var(--admin-input)] border border-[var(--admin-border)] text-[var(--admin-text)] placeholder-[var(--admin-muted)]/40 text-xs focus:outline-hidden focus:border-[var(--admin-accent)] transition"
                placeholder="e.g. Experience the Autumn Golden Season in Hunza"
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium uppercase font-mono tracking-wider text-[var(--admin-muted)] mb-1.5">
                Body / Supporting Text
              </label>
              <textarea
                rows={2}
                value={creativeForm.body}
                onChange={(e) => setCreativeForm({ ...creativeForm, body: e.target.value })}
                className="w-full px-3 py-2.5 rounded-lg bg-[var(--admin-input)] border border-[var(--admin-border)] text-[var(--admin-text)] placeholder-[var(--admin-muted)]/40 text-xs focus:outline-hidden focus:border-[var(--admin-accent)] transition"
                placeholder="Guided eco-tours with certified regional mountaineers."
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium uppercase font-mono tracking-wider text-[var(--admin-muted)] mb-1.5">
                Destination URL <span className="text-[var(--admin-accent)]">*</span>
              </label>
              <input
                type="url"
                required
                value={creativeForm.destinationUrl}
                onChange={(e) => setCreativeForm({ ...creativeForm, destinationUrl: e.target.value })}
                className="w-full px-3 py-2.5 rounded-lg bg-[var(--admin-input)] border border-[var(--admin-border)] text-[var(--admin-text)] placeholder-[var(--admin-muted)]/40 text-xs focus:outline-hidden focus:border-[var(--admin-accent)] transition"
                placeholder="https://example.com/autumn-packages"
              />
              <span className="text-[10px] text-[var(--admin-muted)] mt-1 block">
                Must be a valid https:// URL. Localhost and private intranet IP addresses are blocked.
              </span>
            </div>

            <div>
              <label className="block text-[11px] font-medium uppercase font-mono tracking-wider text-[var(--admin-muted)] mb-1.5">
                Alt Text (Accessibility)
              </label>
              <input
                type="text"
                value={creativeForm.altText}
                onChange={(e) => setCreativeForm({ ...creativeForm, altText: e.target.value })}
                className="w-full px-3 py-2.5 rounded-lg bg-[var(--admin-input)] border border-[var(--admin-border)] text-[var(--admin-text)] placeholder-[var(--admin-muted)]/40 text-xs focus:outline-hidden focus:border-[var(--admin-accent)] transition"
                placeholder="Descriptive alt text for screen readers"
              />
            </div>

            {/* Creative Live Preview Box */}
            <div className="p-4 rounded-xl bg-[var(--admin-input)] border border-[var(--admin-border)] space-y-2">
              <span className="text-[10px] uppercase font-mono text-[var(--admin-muted)] font-bold tracking-wider block">
                Live Reader Preview
              </span>
              <div className="p-4 rounded-lg bg-[var(--admin-surface)] text-[var(--admin-text)] border border-[var(--admin-border)] space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[9px] uppercase font-mono text-[var(--admin-accent)] font-bold tracking-wider">
                    {activeCampaignCreatives?.disclosureLabel || "Advertisement"} &bull; 8bloggen Partner
                  </span>
                </div>
                <strong className="block admin-heading-serif text-base text-[var(--admin-text)]">
                  {creativeForm.headline || "Your Headline Will Display Here"}
                </strong>
                {creativeForm.body && (
                  <p className="text-xs text-[var(--admin-muted)] leading-relaxed">{creativeForm.body}</p>
                )}
              </div>
            </div>

            <div className="pt-4 flex justify-end gap-2.5 border-t border-[var(--admin-border)]">
              <button
                type="button"
                onClick={onCloseCreateCreative}
                className="px-4 py-2 rounded-lg bg-[var(--admin-control)] hover:bg-[#2c3342] text-[var(--admin-text)] border border-[var(--admin-border)] text-xs font-medium transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[var(--admin-accent)] hover:bg-[var(--admin-accent-hover)] text-[#0B0D14] text-xs font-semibold transition cursor-pointer shadow-sm"
              >
                Save Creative
              </button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
