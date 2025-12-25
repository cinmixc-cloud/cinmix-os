import React from 'react';
import { Outlet, NavLink } from 'react-router-dom';

function Layout() {
  return (
    <div>
      <header style={styles.header}>
        <div style={styles.headerContent}>
          <div style={styles.brand}>CinMix OS</div>
          
          <nav style={styles.nav}>
            <NavLink
              to="/dashboard"
              style={({ isActive }) => ({
                ...styles.tab,
                ...(isActive ? styles.tabActive : {}),
              })}
            >
              Dashboard
            </NavLink>
            <NavLink
              to="/services"
              style={({ isActive }) => ({
                ...styles.tab,
                ...(isActive ? styles.tabActive : {}),
              })}
            >
              Services
            </NavLink>
            <NavLink
              to="/deals"
              style={({ isActive }) => ({
                ...styles.tab,
                ...(isActive ? styles.tabActive : {}),
              })}
            >
              Deals
            </NavLink>
            <NavLink
              to="/expenses"
              style={({ isActive }) => ({
                ...styles.tab,
                ...(isActive ? styles.tabActive : {}),
              })}
            >
              Expenses
            </NavLink>
          </nav>

          <div style={styles.pill}>
            <span className="num">Month: 2025-12</span>
          </div>
        </div>
      </header>

      <main>
        <Outlet />
      </main>
    </div>
  );
}

const styles = {
  header: {
    background: '#1a1a1a',
    borderBottom: '1px solid #333',
    padding: '16px 0',
    marginBottom: '20px',
  },
  headerContent: {
    maxWidth: '1400px',
    margin: '0 auto',
    padding: '0 20px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '30px',
  },
  brand: {
    fontSize: '20px',
    fontWeight: '600',
    color: '#e0e0e0',
  },
  nav: {
    display: 'flex',
    gap: '8px',
    flex: 1,
  },
  tab: {
    padding: '8px 16px',
    borderRadius: '20px',
    textDecoration: 'none',
    color: '#aaa',
    fontSize: '14px',
    transition: 'all 0.2s',
  },
  tabActive: {
    background: '#2a2a2a',
    color: '#e0e0e0',
  },
  pill: {
    background: '#2a2a2a',
    padding: '8px 16px',
    borderRadius: '20px',
    fontSize: '14px',
    color: '#e0e0e0',
    whiteSpace: 'nowrap',
  },
};

export default Layout;