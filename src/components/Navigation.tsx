"use client";

import {
  BarChart3,
  ChevronLeft,
  Compass,
  History,
  Moon,
  ReceiptText,
  Settings,
  Sun,
  Users,
  Wallet,
} from "lucide-react";
import type { AppSection } from "@/components/ui/CommandPalette";
import type { ThemeMode } from "@/types/ui";
import { Avatar } from "@/components/ui/Avatar";
import { Brand } from "@/components/Brand";

const navigation: { id: AppSection; label: string; icon: typeof Compass }[] = [
  { id: "overview", label: "Overview", icon: Compass },
  { id: "trips", label: "My trips", icon: Users },
  { id: "expenses", label: "Expenses", icon: ReceiptText },
  { id: "settlements", label: "Settle up", icon: Wallet },
  { id: "analytics", label: "Trip insights", icon: BarChart3 },
];

export function Navigation({
  section,
  onSection,
  collapsed,
  onToggle,
  mobileOpen,
  onCloseMobile,
  theme,
  onToggleTheme,
}: {
  section: AppSection;
  onSection: (section: AppSection) => void;
  collapsed: boolean;
  onToggle: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
}) {
  return (
    <>
      {mobileOpen ? <button className="mobile-nav-scrim" type="button" aria-label="Close navigation" onClick={onCloseMobile} /> : null}
      <aside className={`app-sidebar ${collapsed ? "is-collapsed" : ""} ${mobileOpen ? "mobile-open" : ""}`}>
        <div className="sidebar-brand">
          <Brand compact={collapsed} />
          <button className="icon-button sidebar-collapse" type="button" onClick={onToggle} aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} title={collapsed ? "Expand sidebar" : "Collapse sidebar"}>
            <ChevronLeft size={16} />
          </button>
        </div>
        <div className="sidebar-section-label">YOUR SPACE</div>
        <nav className="sidebar-nav" aria-label="Main navigation">
          {navigation.map((item) => {
            const Icon = item.icon;
            const isActive = section === item.id || (item.id === "expenses" && section === "history");
            return (
              <button
                type="button"
                key={item.id}
                className={`nav-item ${isActive ? "is-active" : ""}`}
                onClick={() => { onSection(item.id); onCloseMobile(); }}
                aria-current={isActive ? "page" : undefined}
                title={collapsed ? item.label : undefined}
              >
                <Icon size={18} strokeWidth={1.8} /><span>{item.label}</span>
                {item.id === "settlements" && !collapsed ? <span className="nav-item-dot" /> : null}
              </button>
            );
          })}
        </nav>
        <div className="sidebar-section-label sidebar-more-label">PREFERENCES</div>
        <nav className="sidebar-nav" aria-label="Preferences">
          <button type="button" className={`nav-item ${section === "settings" ? "is-active" : ""}`} onClick={() => { onSection("settings"); onCloseMobile(); }} title={collapsed ? "Settings" : undefined}>
            <Settings size={18} strokeWidth={1.8} /><span>Settings</span>
          </button>
          <button type="button" className={`nav-item ${section === "history" ? "is-active" : ""}`} onClick={() => { onSection("history"); onCloseMobile(); }} title={collapsed ? "Change history" : undefined}>
            <History size={18} strokeWidth={1.8} /><span>Change history</span>
          </button>
        </nav>
        <div className="sidebar-spacer" />
        <div className="sidebar-destination-note">
          <span className="sidebar-note-star">✳</span>
          {!collapsed ? <span>Good trips are<br />better shared.</span> : null}
        </div>
        <div className="sidebar-profile">
          <Avatar name="Trip keeper" size="sm" />
          {!collapsed ? <span><strong>Trip keeper</strong><small>Private trip space</small></span> : null}
          <button className="theme-toggle sidebar-theme-toggle" type="button" onClick={onToggleTheme} aria-label={`Switch to ${theme === "light" ? "dark" : "light"} theme`} title={`Switch to ${theme === "light" ? "dark" : "light"} theme`}>
            {theme === "light" ? <Moon size={16} /> : <Sun size={16} />}
          </button>
        </div>
      </aside>
      <nav className="mobile-bottom-nav" aria-label="Mobile navigation">
        {navigation.slice(0, 5).map((item) => {
          const Icon = item.icon;
          const isActive = section === item.id || (item.id === "expenses" && section === "history");
          return (
            <button type="button" key={item.id} className={isActive ? "is-active" : ""} onClick={() => onSection(item.id)} aria-current={isActive ? "page" : undefined}>
              <Icon size={18} /><span>{item.id === "analytics" ? "Insights" : item.id === "settlements" ? "Settle" : item.id === "overview" ? "Home" : item.label}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
}
