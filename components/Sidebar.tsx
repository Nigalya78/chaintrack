"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard, Users, ShoppingCart, Hammer,
  Sparkles, DollarSign, LogOut, User, Package,
  SlidersHorizontal, Store, Truck, X, Layers, Wallet, BarChart3,
} from "lucide-react";
import { useState, useEffect } from "react";
import { signOut } from "next-auth/react";
import { useWebLanguage, type WebTranslationKey } from "@/lib/i18n";

const NAV_GROUPS: {
  labelKey: WebTranslationKey;
  items: { nameKey: WebTranslationKey; href: string; icon: typeof LayoutDashboard }[];
}[] = [
  {
    labelKey: "grpOperations",
    items: [
      { nameKey: "navDashboard",   href: "/dashboard",              icon: LayoutDashboard },
      { nameKey: "navPurchases",   href: "/purchases",              icon: ShoppingCart },
      { nameKey: "navLabour",      href: "/labour-transactions",    icon: Hammer },
      { nameKey: "navFinishing",   href: "/finishing-transactions", icon: Sparkles },
      { nameKey: "navSales",       href: "/sales",                  icon: DollarSign },
      { nameKey: "navExpenses",    href: "/expenses",               icon: Wallet },
      { nameKey: "navReports",     href: "/reports",                icon: BarChart3 },
    ],
  },
  {
    labelKey: "grpStock",
    items: [
      { nameKey: "navInventory",   href: "/inventory",   icon: Package },
      { nameKey: "navAdjustments", href: "/adjustments", icon: SlidersHorizontal },
      { nameKey: "navChainTypes",  href: "/chain-types", icon: Layers },
    ],
  },
  {
    labelKey: "grpDirectory",
    items: [
      { nameKey: "navLabourers",   href: "/labour",     icon: Users },
      { nameKey: "navVendors",     href: "/vendors",    icon: Truck },
      { nameKey: "navShops",       href: "/shops",      icon: Store },
      { nameKey: "navSuppliers",   href: "/suppliers",  icon: ShoppingCart },
    ],
  },
];

export function Sidebar() {
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);
  const { t } = useWebLanguage();

  useEffect(() => {
    const handler = () => setIsOpen(p => !p);
    window.addEventListener("toggle-sidebar", handler);
    return () => window.removeEventListener("toggle-sidebar", handler);
  }, []);

  // Close on route change
  useEffect(() => { setIsOpen(false); }, [pathname]);

  // Prevent body scroll when drawer is open on mobile
  useEffect(() => {
    if (isOpen) document.body.style.overflow = "hidden";
    else document.body.style.overflow = "";
    return () => { document.body.style.overflow = ""; };
  }, [isOpen]);

  const handleSignOut = async () => {
    localStorage.removeItem("businessName");
    try { await signOut({ callbackUrl: "/login" }); }
    catch { window.location.href = "/login"; }
  };

  return (
    <>
      {/* ── Backdrop (mobile only) ── */}
      <div
        onClick={() => setIsOpen(false)}
        className={cn(
          "lg:hidden fixed inset-0 bg-black/50 backdrop-blur-sm z-30 transition-opacity duration-300",
          isOpen ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
        )}
        aria-hidden
      />

      {/* ── Sidebar panel ── */}
      <aside
        className={cn(
          "fixed left-0 top-0 z-40 h-screen flex flex-col",
          // Mobile: full width drawer up to 280px; Desktop: fixed 256px
          "w-[280px] lg:w-64",
          "bg-[hsl(214,32%,14%)] border-r border-[hsl(214,32%,22%)]",
          "transition-transform duration-300 ease-in-out",
          isOpen ? "translate-x-0 shadow-2xl" : "-translate-x-full lg:translate-x-0"
        )}
      >
        {/* ── Header ── */}
        <div className="flex items-center justify-between h-16 px-4 border-b border-[hsl(214,32%,22%)] shrink-0">
          <Link href="/dashboard" className="flex items-center min-w-0 flex-1">
            {/* Brand text */}
            <div className="min-w-0">
              <p className="text-[15px] font-bold text-white leading-tight tracking-tight">
                Chain<span className="text-[#C9922A]">Track</span>
              </p>
              <p className="text-[9px] text-[hsl(214,15%,48%)] leading-tight uppercase tracking-wider">
                {t("brandSub")}
              </p>
            </div>
          </Link>
          {/* Close button — mobile only */}
          <button
            onClick={() => setIsOpen(false)}
            className="lg:hidden shrink-0 w-9 h-9 flex items-center justify-center rounded-lg text-[hsl(214,15%,55%)] hover:text-white hover:bg-[hsl(214,32%,22%)] transition-colors ml-1"
            aria-label="Close menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* ── Nav groups ── */}
        <nav className="flex-1 overflow-y-auto custom-scroll py-3 px-3 space-y-4">
          {NAV_GROUPS.map((group) => (
            <div key={group.labelKey}>
              <p className="px-3 mb-1 text-[9px] font-bold uppercase tracking-widest text-[hsl(214,15%,42%)]">
                {t(group.labelKey)}
              </p>
              <div className="space-y-0.5">
                {group.items.map(({ nameKey, href, icon: Icon }) => {
                  const active = pathname === href;
                  return (
                    <Link
                      key={href}
                      href={href}
                      className={cn(
                        // Tall touch targets on mobile
                        "flex items-center gap-3 px-3 py-3 lg:py-2 rounded-lg text-[14px] lg:text-[13px] font-medium transition-all duration-150 active:scale-[0.98]",
                        active
                          ? "bg-[#C9922A] text-white shadow-sm"
                          : "text-[hsl(214,15%,65%)] hover:text-white hover:bg-[hsl(214,32%,22%)]"
                      )}
                    >
                      <Icon className="h-[18px] w-[18px] lg:h-4 lg:w-4 shrink-0" />
                      {t(nameKey)}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* ── Footer ── */}
        <div className="shrink-0 border-t border-[hsl(214,32%,22%)] p-3 space-y-0.5">
          <Link
            href="/profile"
            className={cn(
              "flex items-center gap-3 px-3 py-3 lg:py-2 rounded-lg text-[14px] lg:text-[13px] font-medium transition-all duration-150 active:scale-[0.98]",
              pathname === "/profile"
                ? "bg-[#C9922A] text-white"
                : "text-[hsl(214,15%,65%)] hover:text-white hover:bg-[hsl(214,32%,22%)]"
            )}
          >
            <User className="h-[18px] w-[18px] lg:h-4 lg:w-4 shrink-0" />
            {t("navProfile")}
          </Link>
          <button
            onClick={handleSignOut}
            className="flex items-center gap-3 w-full px-3 py-3 lg:py-2 rounded-lg text-[14px] lg:text-[13px] font-medium text-[hsl(214,15%,55%)] hover:text-red-400 hover:bg-red-950/30 transition-all duration-150 active:scale-[0.98]"
          >
            <LogOut className="h-[18px] w-[18px] lg:h-4 lg:w-4 shrink-0" />
            {t("signOut")}
          </button>
        </div>
      </aside>
    </>
  );
}
