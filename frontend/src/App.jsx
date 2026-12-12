import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { AppProvider, useApp } from './ctx.jsx';
import { api } from './lib.js';
import { Footer } from './components/layout/Footer.jsx';
import { Header } from './components/layout/Header.jsx';
import { RequireAuth } from './components/layout/RequireAuth.jsx';
import { Admin } from './pages/admin/Admin.jsx';
import { Auth } from './pages/auth/Auth.jsx';
import { Bookings } from './pages/customer/Bookings.jsx';
import { Dashboard } from './pages/customer/Dashboard.jsx';
import { DirectBooking } from './pages/customer/DirectBooking.jsx';
import { PostRequest } from './pages/customer/PostRequest.jsx';
import { Home } from './pages/home/Home.jsx';
import { JobDetail } from './pages/jobs/JobDetail.jsx';
import { Jobs } from './pages/jobs/Jobs.jsx';
import { LegalIndex } from './pages/legal/LegalIndex.jsx';
import { LegalPage } from './pages/legal/LegalPage.jsx';
import { LegalReacceptBanner } from './pages/legal/LegalReacceptBanner.jsx';
import { Messages } from './pages/messages/Messages.jsx';
import { Notifications } from './pages/notifications/Notifications.jsx';
import { Profile } from './pages/profile/Profile.jsx';
import { TechnicianProfile } from './pages/technicians/TechnicianProfile.jsx';
import { Technicians } from './pages/technicians/Technicians.jsx';
import { Warranties } from './pages/warranties/Warranties.jsx';
import { Button, Empty, Spinner } from './ui.jsx';

function Shell() {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(true);
  const [unread, setUnread] = useState(0);
  const navigate = useNavigate();
  const loc = useLocation();
  const app = useRef(null);

  useEffect(() => {
    api
      .get('/auth/me')
      .then((r) => setUser(r.data.user))
      .catch(() => {})
      .finally(() => setChecking(false));
  }, []);
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [loc.pathname]);

  const refreshUnread = useCallback(() => {
    api
      .get('/notifications/unread-count')
      .then((r) => setUnread(r.data.count))
      .catch(() => {});
  }, []);
  useEffect(() => {
    if (!user) return setUnread(0);
    refreshUnread();
    const id = setInterval(() => document.visibilityState === 'visible' && refreshUnread(), 30000);
    return () => clearInterval(id);
  }, [user, refreshUnread]);

  const logout = async () => {
    try {
      await api.post('/auth/logout');
    } catch {}
    setUser(null);
    navigate('/');
    app.current?.toast.info('You have signed out.');
  };

  return (
    <AppProvider value={{ user, setUser, refreshUnread, unread }}>
      <Inner
        user={user}
        unread={unread}
        checking={checking}
        logout={logout}
        setUser={setUser}
        appRef={app}
        loc={loc}
      />
    </AppProvider>
  );
}

function Inner({ user, unread, checking, logout, setUser, appRef, loc }) {
  const ctx = useApp();
  appRef.current = ctx;
  return (
    <>
      <a href="#main" className="skip">
        Skip to content
      </a>
      <Header user={user} unread={unread} onLogout={logout} />
      <LegalReacceptBanner />
      <div id="main" className="route" key={loc.pathname}>
        {checking ? (
          <Spinner label="Checking your session" />
        ) : (
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/login" element={<Auth type="login" />} />
            <Route path="/register" element={<Auth type="register" />} />
            <Route path="/jobs" element={<Jobs />} />
            <Route path="/jobs/:id" element={<JobDetail />} />
            <Route path="/technicians" element={<Technicians />} />
            <Route path="/technicians/:id" element={<TechnicianProfile />} />
            <Route
              path="/technicians/:id/book"
              element={
                <RequireAuth user={user} roles={['customer']}>
                  <DirectBooking />
                </RequireAuth>
              }
            />
            <Route
              path="/requests/new"
              element={
                <RequireAuth user={user} roles={['customer']}>
                  <PostRequest />
                </RequireAuth>
              }
            />
            <Route
              path="/dashboard"
              element={
                <RequireAuth user={user}>
                  {user?.role === 'admin' ? <Navigate to="/admin" replace /> : <Dashboard />}
                </RequireAuth>
              }
            />
            <Route
              path="/bookings"
              element={
                <RequireAuth user={user} roles={['customer', 'technician']}>
                  <Bookings />
                </RequireAuth>
              }
            />
            <Route
              path="/messages"
              element={
                <RequireAuth user={user}>
                  <Messages />
                </RequireAuth>
              }
            />
            <Route
              path="/warranties"
              element={
                <RequireAuth user={user} roles={['customer', 'technician']}>
                  <Warranties />
                </RequireAuth>
              }
            />
            <Route
              path="/notifications"
              element={
                <RequireAuth user={user}>
                  <Notifications />
                </RequireAuth>
              }
            />
            <Route
              path="/profile"
              element={
                <RequireAuth user={user}>
                  <Profile />
                </RequireAuth>
              }
            />
            <Route
              path="/admin"
              element={
                <RequireAuth user={user} roles={['admin']}>
                  <Admin />
                </RequireAuth>
              }
            />
            <Route path="/legal" element={<LegalIndex />} />
            <Route path="/terms" element={<LegalPage type="terms" />} />
            <Route path="/customer-agreement" element={<LegalPage type="customer_agreement" />} />
            <Route
              path="/technician-agreement"
              element={<LegalPage type="technician_agreement" />}
            />
            <Route path="/privacy" element={<LegalPage type="privacy" />} />
            <Route path="/cancellation-policy" element={<LegalPage type="cancellation" />} />
            <Route path="/warranty-policy" element={<LegalPage type="warranty" />} />
            <Route path="/refund-payment-policy" element={<LegalPage type="refund_payment" />} />
            <Route
              path="*"
              element={
                <main className="container page">
                  <Empty
                    icon="Search"
                    title="Page not found"
                    text="The page you are looking for does not exist or has moved."
                    action={
                      <Button as={Link} to="/">
                        Back to home
                      </Button>
                    }
                  />
                </main>
              }
            />
          </Routes>
        )}
      </div>
      <Footer />
    </>
  );
}

export default Shell;
