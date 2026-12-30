import React from "react";
import { BUSINESS_INFO } from "../config/businessInfo";

const POLICY_LINKS = [
  { path: "/contact", label: "Contact Us" },
  { path: "/terms", label: "Terms & Conditions" },
  { path: "/privacy", label: "Privacy Policy" },
  { path: "/refund-policy", label: "Refund & Cancellation" },
  { path: "/shipping-policy", label: "Shipping & Delivery" }
];

export default function SiteLayout({ currentPath, onNavigate, children }) {
  function handleLinkClick(e, path) {
    e.preventDefault();
    onNavigate(path);
  }

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      {/* Shared Top Navigation */}
      <nav className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6 lg:px-8">
          <a
            href="/"
            onClick={(e) => handleLinkClick(e, "/")}
            className="flex items-center gap-2.5 text-slate-900"
          >
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-600 text-sm font-bold text-white shadow-sm">
              MP
            </span>
            <span className="text-base font-bold tracking-tight">
              {BUSINESS_INFO.name}
            </span>
          </a>

          <div className="flex flex-wrap items-center gap-2 text-sm font-medium">
            <a
              href="/"
              onClick={(e) => handleLinkClick(e, "/")}
              className={`rounded-lg px-3 py-1.5 transition ${
                currentPath === "/"
                  ? "bg-slate-100 text-slate-900"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              Home
            </a>
            <a
              href="/products"
              onClick={(e) => handleLinkClick(e, "/products")}
              className={`rounded-lg px-3 py-1.5 transition ${
                currentPath === "/products"
                  ? "bg-slate-100 text-slate-900"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              Products
            </a>
            <a
              href="/shipping-policy"
              onClick={(e) => handleLinkClick(e, "/shipping-policy")}
              className={`rounded-lg px-3 py-1.5 transition ${
                currentPath === "/shipping-policy"
                  ? "bg-slate-100 text-slate-900"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              Delivery
            </a>
            <a
              href="/contact"
              onClick={(e) => handleLinkClick(e, "/contact")}
              className={`rounded-lg px-3 py-1.5 transition ${
                currentPath === "/contact"
                  ? "bg-slate-100 text-slate-900"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              Contact
            </a>
            <a
              href="/dashboard"
              onClick={(e) => handleLinkClick(e, "/dashboard")}
              className={`rounded-xl px-3.5 py-1.5 font-semibold transition ${
                currentPath === "/dashboard"
                  ? "bg-indigo-700 text-white"
                  : "bg-indigo-600 text-white hover:bg-indigo-700"
              }`}
            >
              Dashboard
            </a>
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <main className="flex-1">{children}</main>

      {/* Footer with Required Policy Links */}
      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
          <div className="grid gap-6 md:grid-cols-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900">{BUSINESS_INFO.name}</h3>
              <p className="mt-2 max-w-md text-xs leading-relaxed text-slate-600">
                {BUSINESS_INFO.address}
              </p>
              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
                <a href={BUSINESS_INFO.phoneHref} className="hover:text-indigo-600">
                  {BUSINESS_INFO.phone}
                </a>
                <a href={BUSINESS_INFO.emailHref} className="hover:text-indigo-600">
                  {BUSINESS_INFO.email}
                </a>
              </div>
            </div>

            <div className="md:text-right">
              <h3 className="text-sm font-bold text-slate-900">Policies &amp; Support</h3>
              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-2 text-xs font-medium text-slate-600 md:justify-end">
                {POLICY_LINKS.map((link) => (
                  <a
                    key={link.path}
                    href={link.path}
                    onClick={(e) => handleLinkClick(e, link.path)}
                    className="hover:text-indigo-600 hover:underline"
                  >
                    {link.label}
                  </a>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-6 border-t border-slate-100 pt-4 text-xs text-slate-500">
            © {new Date().getFullYear()} {BUSINESS_INFO.name}. All rights reserved.
          </div>
        </div>
      </footer>
    </div>
  );
}
