import { useEffect, useRef, useState } from 'react';
import { useT } from '../lib/i18n.js';
import { Infinity as InfinityIcon, Crown, Bell, Maximize, Minimize, Menu, Heart } from 'lucide-react';

export default function TopBar({ onMenu, onPremium, notifications, onReadAll }) {
  const t = useT();
  const [full, setFull] = useState(false);
  const [open, setOpen] = useState(false);
  const bellRef = useRef(null);
  const unread = notifications.filter((n) => !n.read).length;

  useEffect(() => {
    const onChange = () => setFull(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => { if (!bellRef.current?.contains(e.target)) setOpen(false); };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, [open]);

  const toggleFull = () => {
    try {
      if (document.fullscreenElement) document.exitFullscreen();
      else document.documentElement.requestFullscreen();
    } catch { /* fullscreen not available */ }
  };

  return (
    <header className="topbar">
      <button className="icon-btn mobile-menu" onClick={onMenu} aria-label="Open menu"><Menu size={22} /></button>
      <div className="top-pill">
        <InfinityIcon size={42} strokeWidth={2.4} />
        <span>{t('Together Forever')}</span>
        <Heart size={20} />
      </div>
      <div className="top-right">
        <button className="premium" onClick={onPremium}><Crown size={22} /> {t('Premium')}</button>
        <div className="bell-wrap" ref={bellRef}>
          <button className="icon-btn" onClick={() => setOpen((v) => !v)} aria-label={`Notifications, ${unread} unread`}>
            <Bell size={24} />
            {unread > 0 && <b className="badge">{unread}</b>}
          </button>
          {open && (
            <div className="notif" role="menu">
              <div className="notif-head">
                <b>{t('Notifications')}</b>
                <button onClick={() => { onReadAll(); }}>{t('Mark all read')}</button>
              </div>
              {notifications.map((n) => (
                <div key={n.id} className={`notif-item ${n.read ? '' : 'unread'}`}>
                  <span>{n.icon}</span>
                  <div><b>{n.title}</b><small>{n.body}</small></div>
                </div>
              ))}
            </div>
          )}
        </div>
        <button className="icon-btn" onClick={toggleFull} aria-label={full ? 'Exit full screen' : 'Full screen'}>
          {full ? <Minimize size={24} /> : <Maximize size={24} />}
        </button>
      </div>
    </header>
  );
}
