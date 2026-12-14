
import React, { useState, useRef, useEffect } from 'react';
import { NavLink, Link, useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { useToast } from '../../context/ToastContext';
import { selectCartCount } from '../../store/slices/cartSlice';
import NotificationCenter from './NotificationCenter';
import AuthModal from '../auth/AuthModal';

import {
  Briefcase,
  ShoppingBag,
  LayoutDashboard,
  UserCheck,
  PlusCircle,
  Sun,
  Moon,
  Menu,
  X,
  Building2,
  LogIn,
  LogOut,
  UserPlus
} from 'lucide-react';

export const Navbar = () => {
  const {
    user,
    role,
    isAuthenticated,
    isRecruiter,
    switchRole,
    openLoginModal,
    openRegisterModal,
    logout
  } = useAuth();

  const { theme, toggleTheme } = useTheme();
  const { addToast } = useToast();
  const cartCount = useSelector(selectCartCount);

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);

  const dropdownRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    const handleOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setUserDropdownOpen(false);
      }
    };

    if (userDropdownOpen) {
      document.addEventListener('mousedown', handleOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleOutside);
    };
  }, [userDropdownOpen]);

  const handleDemoSwitch = async (nextRole) => {
    try {
      await switchRole(nextRole);

      addToast({
        type: 'success',
        title: `Signed in as ${nextRole === 'recruiter' ? 'Recruiter' : 'Job Seeker'}`,
        message:
          nextRole === 'recruiter'
            ? 'Switched to Sarah Jenkins (Recruiter demo account).'
            : 'Switched to Alex Rivera (Candidate demo account).'
      });
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Switch Failed',
        message: err.message || 'Unable to authenticate with the backend server.'
      });
    }
  };

  const handleLogout = () => {
    setUserDropdownOpen(false);
    setMobileMenuOpen(false);
    logout();

    addToast({
      type: 'info',
      title: 'Signed Out',
      message: 'You have been signed out of your CareerConnect session.'
    });
  };

  const navLinks = [
    { label: 'Explore Jobs', to: '/jobs', icon: Briefcase },
    { label: 'Candidate Portfolio', to: '/portfolio', icon: UserCheck },
    ...(!isRecruiter
      ? [{ label: 'Job Basket', to: '/cart', icon: ShoppingBag, count: cartCount }]
      : []),
    { label: 'Dashboard', to: '/dashboard', icon: LayoutDashboard },
    ...(isRecruiter
      ? [{ label: 'Post Vacancy', to: '/post-job', icon: PlusCircle }]
      : [])
  ];

  return (
    <>
      {/* NAVBAR */}
      <header className="sticky top-0 z-40 w-full border-b border-slate-200/80 bg-white/85 backdrop-blur-md dark:border-slate-800/80 dark:bg-slate-950/85 transition-colors">

        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-4 sm:px-6 lg:px-8">

          {/* Logo */}
          <Link to="/" className="flex items-center gap-2.5 group shrink-0">
            <div className="flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-2xl bg-gradient-to-tr from-indigo-600 to-violet-500 text-white shadow-md shadow-indigo-500/25 transition group-hover:scale-105">
              <Briefcase size={19} strokeWidth={2.4} />
            </div>

            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-base sm:text-lg font-black tracking-tight text-slate-900 dark:text-white">
                  Career<span className="text-indigo-600 dark:text-indigo-400">Connect</span>
                </span>

                <span className="hidden sm:inline-block rounded-md bg-indigo-50 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-indigo-600 dark:bg-indigo-950 dark:text-indigo-300 border border-indigo-200/50 dark:border-indigo-800/50">
                  Portal
                </span>
              </div>

              <p className="text-[10px] font-medium text-slate-500 dark:text-slate-400 hidden xl:block">
                Job Portal & Talent Marketplace
              </p>
            </div>
          </Link>

          {/* Desktop Navigation */}
          <nav aria-label="Primary Navigation" className="hidden lg:flex items-center gap-1">
            {navLinks.map((link) => {
              const Icon = link.icon;

              return (
                <NavLink
                  key={link.to}
                  to={link.to}
                  className={({ isActive }) =>
                    `relative flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition-all focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                      isActive
                        ? 'bg-indigo-50 text-indigo-600 dark:bg-indigo-950/70 dark:text-indigo-300'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
                    }`
                  }
                >
                  <Icon size={15} />
                  <span>{link.label}</span>

                  {link.count !== undefined && link.count > 0 && (
                    <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-indigo-600 px-1 text-[10px] font-bold text-white">
                      {link.count}
                    </span>
                  )}
                </NavLink>
              );
            })}
          </nav>

          {/* Right Actions */}
          <div className="flex items-center gap-2">

            {/* Recruiter Post Job */}
            {isRecruiter && (
              <button
                type="button"
                onClick={() => navigate('/post-job')}
                className="hidden md:inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-indigo-700 px-3.5 py-2 text-xs font-semibold text-white shadow-sm shadow-indigo-600/20 transition hover:from-indigo-500 hover:to-indigo-600 active:scale-95"
              >
                <PlusCircle size={14} />
                <span>Post a Job</span>
              </button>
            )}

            {/* Notifications */}
            <NotificationCenter />

            {/* Theme Toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="rounded-xl border border-slate-200 p-2 text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
            </button>

            {/* Authenticated User */}
            {isAuthenticated && user ? (
              <div className="relative" ref={dropdownRef}>

                <button
                  type="button"
                  onClick={() => setUserDropdownOpen((prev) => !prev)}
                  aria-expanded={userDropdownOpen}
                  aria-haspopup="menu"
                  aria-label="Account menu"
                  className="flex items-center gap-2 rounded-2xl border border-slate-200/80 bg-slate-50/80 py-1 pl-1 pr-2.5 cursor-pointer hover:border-indigo-300 transition dark:border-slate-800 dark:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <img
                    src={user.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80'}
                    alt={user.name}
                    className="h-7 w-7 rounded-xl object-cover ring-2 ring-indigo-500/20"
                  />

                  <div className="hidden xl:block text-left">
                    <p className="text-xs font-bold leading-tight text-slate-900 dark:text-white max-w-[110px] truncate">
                      {user.name}
                    </p>

                    <p className="text-[10px] font-medium text-slate-500 dark:text-slate-400 capitalize">
                      {role === 'recruiter' ? 'Recruiter' : 'Candidate'}
                    </p>
                  </div>
                </button>

                {userDropdownOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 mt-2 w-60 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl dark:border-slate-800 dark:bg-slate-900 z-50 animate-fade-in"
                  >
                    <div className="px-3 py-2 border-b border-slate-100 dark:border-slate-800">
                      <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        {user.name}
                      </p>

                      <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                        {user.email}
                      </p>

                      <span className="inline-block mt-1 rounded bg-indigo-50 dark:bg-indigo-950 px-1.5 py-0.5 text-[9px] font-bold text-indigo-600 dark:text-indigo-400 uppercase">
                        Role: {role === 'recruiter' ? 'Recruiter' : 'Candidate'}
                      </span>
                    </div>

                    <div className="py-1 space-y-0.5">

                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setUserDropdownOpen(false);
                          navigate('/dashboard');
                        }}
                        className="w-full flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 text-left transition"
                      >
                        <LayoutDashboard size={14} />
                        <span>My Dashboard</span>
                      </button>

                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setUserDropdownOpen(false);
                          handleDemoSwitch(role === 'seeker' ? 'recruiter' : 'seeker');
                        }}
                        className="w-full flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 text-left transition"
                      >
                        {role === 'seeker' ? <Building2 size={14} /> : <UserCheck size={14} />}

                        <span>
                          Switch to Demo {role === 'seeker' ? 'Recruiter' : 'Candidate'}
                        </span>
                      </button>

                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setUserDropdownOpen(false);
                          openLoginModal();
                        }}
                        className="w-full flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-indigo-600 hover:bg-indigo-50 dark:text-indigo-400 dark:hover:bg-indigo-950/40 text-left transition"
                      >
                        <LogIn size={14} />
                        <span>Sign In / Switch Account</span>
                      </button>

                      <button
                        type="button"
                        role="menuitem"
                        onClick={handleLogout}
                        className="w-full flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40 text-left transition"
                      >
                        <LogOut size={14} />
                        <span>Sign Out</span>
                      </button>

                    </div>
                  </div>
                )}
              </div>
            ) : (

              /* Guest Sign In / Register */
              <div className="hidden sm:flex items-center gap-2">

                <button
                  type="button"
                  onClick={openLoginModal}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 transition focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <LogIn size={14} />
                  <span>Sign In</span>
                </button>

                <button
                  type="button"
                  onClick={openRegisterModal}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm shadow-indigo-600/20 hover:bg-indigo-700 transition active:scale-95 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <UserPlus size={14} />
                  <span>Register</span>
                </button>

              </div>
            )}

            {/* Mobile Menu Button */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              className="lg:hidden rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
            </button>

          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-slate-200 bg-white/95 px-4 pt-3 pb-6 backdrop-blur-md dark:border-slate-800 dark:bg-slate-950/95 animate-slide-up">

            <div className="flex flex-col gap-1">
              {navLinks.map((link) => {
                const Icon = link.icon;

                return (
                  <NavLink
                    key={link.to}
                    to={link.to}
                    onClick={() => setMobileMenuOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
                        isActive
                          ? 'bg-indigo-50 text-indigo-600 dark:bg-indigo-950/70 dark:text-indigo-300'
                          : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-900'
                      }`
                    }
                  >
                    <div className="flex items-center gap-2.5">
                      <Icon size={17} />
                      <span>{link.label}</span>
                    </div>

                    {link.count !== undefined && link.count > 0 && (
                      <span className="rounded-full bg-indigo-600 px-2 py-0.5 text-xs font-bold text-white">
                        {link.count}
                      </span>
                    )}
                  </NavLink>
                );
              })}
            </div>

            <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2">

              {!isAuthenticated ? (
                <div className="grid grid-cols-2 gap-2">

                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      openLoginModal();
                    }}
                    className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 py-2.5 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200"
                  >
                    <LogIn size={14} />
                    <span>Sign In</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      openRegisterModal();
                    }}
                    className="flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 py-2.5 text-xs font-semibold text-white"
                  >
                    <UserPlus size={14} />
                    <span>Register</span>
                  </button>

                </div>
              ) : (

                <button
                  type="button"
                  onClick={handleLogout}
                  className="w-full flex items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 py-2.5 text-xs font-semibold text-rose-600 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-400"
                >
                  <LogOut size={14} />
                  <span>Sign Out ({user?.name})</span>
                </button>

              )}
            </div>
          </div>
        )}

      </header>

      {/* IMPORTANT: AuthModal is now outside the sticky header */}
      <AuthModal />

    </>
  );
};

export default Navbar;
