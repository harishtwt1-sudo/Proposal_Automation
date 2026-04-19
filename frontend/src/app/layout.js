'use client';
import './globals.css';
import { Toaster } from 'react-hot-toast';
import { usePathname } from 'next/navigation';
import Link from 'next/link';
import { useState, useEffect } from 'react';
import { getUser, clearToken } from '@/lib/api';
import {
  LayoutDashboard, Users, Package, DollarSign, FileText, Zap, FileCheck,
  RefreshCw, CheckCircle, BarChart3, Settings, LogOut, Menu, X, Send, ShieldAlert,
  ChevronLeft, ChevronRight
} from 'lucide-react';

const getNavItems = (role) => {
  const items = [
    { label: 'Dashboard', href: '/', icon: LayoutDashboard },
    { section: 'Documents' },
    { label: 'Quick Quote', href: '/quotes/new', icon: Zap },
    { label: 'Full Proposal', href: '/proposals/new', icon: FileCheck },
    { label: 'Documents', href: '/documents', icon: FileText },
    { label: 'Renewals', href: '/renewals', icon: RefreshCw },
    { label: 'Approvals', href: '/approvals', icon: CheckCircle },
    { section: 'Masters' },
    { label: 'Employees', href: '/employees', icon: Users },
    { label: 'Customers', href: '/customers', icon: Users },
    { label: 'Products', href: '/products', icon: Package },
    { label: 'Price Lists', href: '/price-lists', icon: DollarSign },
    { label: 'Templates', href: '/templates', icon: FileText },
    { section: 'Analytics' },
    { label: 'Reports', href: '/reports', icon: BarChart3 },
    { label: 'Bulk Email', href: '/bulk-email', icon: Send },
  ];

  if (role === 'admin') {
    items.push(
      { section: 'Administration' },
      { label: 'User Management', href: '/users', icon: ShieldAlert }
    );
  }

  items.push({ label: 'Settings', href: '/settings', icon: Settings });
  return items;
};

export default function RootLayout({ children }) {
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);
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
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500;600;700;800&display=swap" rel="stylesheet" />
      </head>
      <body>
        <Toaster position="top-right" />
        <div className="app-layout">
          {/* Mobile overlay */}
          <div className={`sidebar-overlay ${sidebarOpen ? 'open' : ''}`} onClick={() => setSidebarOpen(false)} />

          {/* Sidebar */}
          <aside className={`sidebar ${sidebarOpen ? 'open' : ''} ${isCollapsed ? 'collapsed' : ''}`}>
            <button 
              className="collapse-toggle" 
              onClick={() => setIsCollapsed(!isCollapsed)}
              title={isCollapsed ? "Expand Menu" : "Collapse Menu"}
            >
              {isCollapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
            </button>
            <div className="sidebar-brand">
              {!isCollapsed ? (
                <>
                  <h1 style={{ fontSize: '28px', fontWeight: 900 }}>Touchworld</h1>
                  <span style={{ fontSize: '12px' }}>Proposal Automata</span>
                </>
              ) : (
                <h1 style={{ fontSize: '28px', fontWeight: 900, textAlign: 'center' }}>TW</h1>
              )}
            </div>

            <nav className="sidebar-nav">
              {getNavItems(user?.role).map((item, i) => {
                if (item.section) {
                  return <div key={i} className="nav-section" style={{ display: isCollapsed ? 'none' : 'block' }}>{item.section}</div>;
                }
                const Icon = item.icon;
                const isActive = pathname === item.href || (item.href !== '/' && pathname.startsWith(item.href));
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={isActive ? 'active' : ''}
                    onClick={() => setSidebarOpen(false)}
                    title={isCollapsed ? item.label : undefined}
                  >
                    <Icon size={isCollapsed ? 22 : 18} style={{ flexShrink: 0 }} />
                    {!isCollapsed && <span className="nav-label">{item.label}</span>}
                  </Link>
                );
              })}
            </nav>

            <div className="sidebar-user" style={{ flexDirection: isCollapsed ? 'column' : 'row', justifyContent: 'center' }}>
              <div className="avatar" style={{ margin: isCollapsed ? '0 auto' : '0' }}>{user?.name?.charAt(0) || 'U'}</div>
              {!isCollapsed && (
                <div className="user-info">
                  <div className="name">{user?.name || 'User'}</div>
                  <div className="role">{user?.role || ''}</div>
                </div>
              )}
              <button className="btn btn-ghost btn-icon" onClick={() => { clearToken(); window.location.href = '/login'; }} title="Logout">
                <LogOut size={18} />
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
