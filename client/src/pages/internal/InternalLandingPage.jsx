// client/src/pages/internal/InternalLandingPage.jsx

import React, { useContext } from "react";
import { Link } from "react-router-dom";
import { AuthContext } from "../../context/AuthContext";
import InternalModeratorLayout from "../../components/layout/InternalModeratorLayout";
import SEO from "../../components/common/SEO";
import {
  HiOutlineClipboardCheck,
  HiOutlineOfficeBuilding,
  HiOutlineUsers,
  HiOutlineCollection,
  HiOutlineSpeakerphone,
  HiOutlineMail,
  HiOutlineArrowRight,
  HiOutlineExternalLink,
  HiOutlineShieldCheck
} from "react-icons/hi";

export default function InternalLandingPage() {
  const { user } = useContext(AuthContext);
  const isAdmin = user?.role === "admin" || user?.isAdmin === true;

  const cards = [
    {
      title: "Review Queue",
      description: "Perform source verification, fact-checking, and editorial approval on submitted reference articles.",
      href: "/internal/moderation",
      icon: HiOutlineClipboardCheck,
      badge: "CORE OPERATIONS",
      roles: ["moderator", "admin"],
    },
    {
      title: "Organizations Desk",
      description: "Manage verified institutional publishers, audit documentation, and domain verification.",
      href: "/internal/organizations",
      icon: HiOutlineOfficeBuilding,
      badge: "ADMIN ONLY",
      roles: ["admin"],
    },
    {
      title: "User Management & Access Control",
      description: "Promote writers, assign moderator/admin roles, inspect trust tiers, and enforce account restrictions.",
      href: "/internal/users",
      icon: HiOutlineUsers,
      badge: "SECURITY & ROLES",
      roles: ["admin"],
    },
    {
      title: "Plans & Publishing Quotas",
      description: "Configure subscription tiers, article publishing allowances, storage limits, and team seats.",
      href: "/internal/plans",
      icon: HiOutlineCollection,
      badge: "MONETIZATION",
      roles: ["admin"],
    },
    {
      title: "Advertising & Sponsorships",
      description: "Manage direct editorial advertising campaigns, review creatives, and monitor click/impression metrics.",
      href: "/internal/advertising",
      icon: HiOutlineSpeakerphone,
      badge: "MONETIZATION",
      roles: ["admin"],
    },
    {
      title: "Contact Inbox",
      description: "Review public reader enquiries, article corrections, contribution queries, and editorial outreach messages.",
      href: "/internal/contact",
      icon: HiOutlineMail,
      badge: "READER OPERATIONS",
      roles: ["admin"],
    },
  ];

  const visibleCards = cards.filter((card) =>
    card.roles.includes(isAdmin ? "admin" : "moderator")
  );

  return (
    <InternalModeratorLayout>
      <SEO
        title="Editorial Desk Overview — 8bloggen Internal"
        description="8bloggen Internal Editorial Operations & Governance Desk"
        noindex={true}
      />

      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 min-[1200px]:px-8 py-6 w-full flex-1">
        {/* ------------------------------------------------------------- */}
        {/* OVERVIEW BAND                                                 */}
        {/* ------------------------------------------------------------- */}
        <section
          className="border border-[var(--admin-border)] bg-[var(--admin-surface)] rounded-[16px] p-6 mb-8"
          aria-labelledby="overview-heading"
        >
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="max-w-[760px]">
              {/* Operational eyebrow & Role label */}
              <div className="flex items-center space-x-3 mb-2 flex-wrap gap-y-1">
                <span className="inline-flex items-center gap-1.5 text-[11px] leading-[16px] font-medium uppercase tracking-wider text-[var(--admin-muted)]">
                  <HiOutlineShieldCheck className="text-[13px] text-[var(--admin-accent)] shrink-0" aria-hidden="true" />
                  <span>8bloggen Operations</span>
                </span>
                <span className="text-[11px] leading-[16px] font-sans text-[var(--admin-muted)]">
                  &bull; Role: <span className="text-[var(--admin-text)] font-medium capitalize">{user?.role || "Moderator"}</span>
                </span>
              </div>

              {/* Exact Heading */}
              <h1
                id="overview-heading"
                className="text-[26px] leading-[34px] max-sm:text-[22px] max-sm:leading-[30px] admin-heading-serif font-normal text-[var(--admin-text)] tracking-normal break-words"
              >
                Editorial Operations &amp; Governance Desk
              </h1>

              {/* Exact Support Copy */}
              <p className="mt-2 text-[14px] leading-[22px] text-[var(--admin-muted)] admin-ui-sans">
                Centralized command for 8bloggen source verification, content moderation, verified publishers, user access control, and commercial systems.
              </p>
            </div>

            {/* Contributor Workspace Action */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
              <Link
                to="/workspace"
                className="min-h-[40px] inline-flex items-center justify-center gap-2 px-4 py-2 text-[13px] leading-[20px] font-medium rounded-[12px] bg-[var(--admin-control)] hover:bg-[var(--admin-surface-raised)] text-[var(--admin-text)] border border-[var(--admin-border)] transition-colors cursor-pointer"
                title="Switch to Contributor Workspace"
              >
                <span>Contributor Workspace</span>
                <HiOutlineExternalLink className="text-[14px] text-[var(--admin-muted)] shrink-0" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </section>

        {/* ------------------------------------------------------------- */}
        {/* SIX DESK CARDS GRID                                           */}
        {/* 3 cols >=1200px, 2 cols 768-1199px, 1 col <768px             */}
        {/* ------------------------------------------------------------- */}
        <div className="grid grid-cols-1 md:grid-cols-2 min-[1200px]:grid-cols-3 gap-4 md:gap-6">
          {visibleCards.map((card) => {
            const Icon = card.icon;
            return (
              <Link
                key={card.href}
                to={card.href}
                className="admin-desk-card p-6 flex flex-col justify-between min-h-[244px] group cursor-pointer focus:outline-none"
              >
                {/* Top Section */}
                <div>
                  {/* Icon & Category Chip Row */}
                  <div className="flex items-center justify-between gap-2 flex-wrap mb-4">
                    {/* 40px Icon Tile with 10px Radius and Amber Icon */}
                    <div className="w-10 h-10 rounded-[10px] bg-[var(--admin-icon-surface)] border border-[var(--admin-border)] flex items-center justify-center text-[var(--admin-accent)] shrink-0">
                      <Icon className="text-[20px]" aria-hidden="true" />
                    </div>

                    {/* Category Chip */}
                    <span className="text-[11px] leading-[16px] font-sans font-medium uppercase px-2 py-1 rounded-[6px] bg-[var(--admin-control)] text-[var(--admin-muted)] border border-[var(--admin-border)]">
                      {card.badge}
                    </span>
                  </div>

                  {/* Title (16px below icon row) */}
                  <h2 className="mt-4 text-[20px] leading-[26px] admin-heading-serif font-normal text-[var(--admin-text)] group-hover:text-[var(--admin-accent)] transition-colors break-words">
                    {card.title}
                  </h2>

                  {/* Description (8px below title) */}
                  <p className="mt-2 text-[14px] leading-[22px] admin-ui-sans text-[var(--admin-muted)]">
                    {card.description}
                  </p>
                </div>

                {/* Footer Action Row (margin-top auto, >= 20px separation, 1px divider, 16px top padding) */}
                <div className="mt-auto pt-4 border-t border-[var(--admin-border)] flex items-center justify-between text-[13px] leading-[20px] font-medium text-[var(--admin-accent)] group-hover:text-[var(--admin-accent-hover)] transition-colors">
                  <span>Enter Desk</span>
                  <HiOutlineArrowRight className="text-[16px] shrink-0" aria-hidden="true" />
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </InternalModeratorLayout>
  );
}
