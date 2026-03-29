'use client';
import './globals.css';
import { Toaster } from 'react-hot-toast';
import { usePathname } from 'next/navigation';
import Link from 'next/link';
import { useState, useEffect } from 'react';
import { getUser, clearToken } from '@/lib/api';
import {
  LayoutDashboard, Users, Package, DollarSign, FileText, Zap, FileCheck,
  RefreshCw, CheckCircle, BarChart3, Settings, LogOut, Menu, X, Send
} from 'lucide-react';

const navItems = [
  { label: 'Dashboard', href: '/', icon: LayoutDashboard },
  { section: 'Documents' },
  { label: 'Quick Quote', href: '/quotes/new', icon: Zap },
  { label: 'Full Proposal', href: '/proposals/new', icon: FileCheck },
  { label: 'Documents', href: '/documents', icon: FileText },
  { label: 'Renewals', href: '/renewals', icon: RefreshCw },
  { label: 'Approvals', href: '/approvals', icon: CheckCircle },
  { section: 'Masters' },
  { label: 'Customers', href: '/customers', icon: Users },
  { label: 'Products', href: '/products', icon: Package },
  { label: 'Price Lists', href: '/price-lists', icon: DollarSign },
  { label: 'Templates', href: '/templates', icon: FileText },
  { section: 'Analytics' },
  { label: 'Reports', href: '/reports', icon: BarChart3 },
  { label: 'Settings', href: '/settings', icon: Settings },
];

export default function RootLayout({ children }) {
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [user, setUser] = useState(null);

  useEffect(() => { setUser(getUser()); }, []);

  if (pathname === '/login') {
    return (
      <html lang="en"><body><Toaster position="top-right" />{children}</body></html>
    );
  }

  return (
    <html lang="en">
      <head>
        <title>Touchworld Proposal Automation</title>
        <meta name="description" content="Internal quotation and proposal automation system for Touchworld Technology LLC" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
      </head>
      <body>
        <Toaster position="top-right" />
        <div className="app-layout">
          {/* Mobile overlay */}
          <div className={`sidebar-overlay ${sidebarOpen ? 'open' : ''}`} onClick={() => setSidebarOpen(false)} />

          {/* Sidebar */}
          <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
            <div className="sidebar-brand">
              <h1>Touchworld</h1>
              <span>Proposal Automation</span>
            </div>

            <nav className="sidebar-nav">
              {navItems.map((item, i) => {
                if (item.section) {
                  return <div key={i} className="nav-section">{item.section}</div>;
                }
                const Icon = item.icon;
                const isActive = pathname === item.href || (item.href !== '/' && pathname.startsWith(item.href));
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={isActive ? 'active' : ''}
                    onClick={() => setSidebarOpen(false)}
                  >
                    <Icon size={18} />
                    {item.label}
                  </Link>
                );
              })}
            </nav>

            <div className="sidebar-user">
              <div className="avatar">{user?.name?.charAt(0) || 'U'}</div>
              <div className="user-info">
                <div className="name">{user?.name || 'User'}</div>
                <div className="role">{user?.role || ''}</div>
              </div>
              <button className="btn btn-ghost btn-icon" onClick={() => { clearToken(); window.location.href = '/login'; }} title="Logout">
                <LogOut size={16} />
              </button>
            </div>
          </aside>

          {/* Mobile toggle */}
          <button className="sidebar-toggle" onClick={() => setSidebarOpen(!sidebarOpen)}>
            {sidebarOpen ? <X size={24} /> : <Menu size={24} />}
          </button>

          {/* Main content */}
          <main className="main-content">
            {children}
          </main>
        </div>
      </body>
    </html>
  );
}
