// Site header for /cad: GUNTERS left; Portfolio (to /resume/) and About ▾ (About, Privacy)
// right. Styled to match the portfolio header. No app controls live here: file-open is in the
// left panel and drag/drop stays global.
import { useEffect, useRef, useState } from 'react';
import styles from './SiteHeader.module.css';

export function Header() {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (ev: PointerEvent) => {
      if (!wrapRef.current?.contains(ev.target as Node)) setOpen(false);
    };
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  return (
    <header className={styles.bar}>
      <div className={styles.brand}>GUNTERS</div>
      <nav className={styles.nav} aria-label="Main navigation">
        <a className={styles.portfolio} href="/resume/">
          Portfolio
        </a>
        <div className={styles.menuWrap} ref={wrapRef}>
          <button
            type="button"
            ref={buttonRef}
            className={styles.menuButton}
            aria-expanded={open}
            aria-controls="site-about"
            onClick={() => setOpen((o) => !o)}
          >
            About <span aria-hidden="true">▾</span>
          </button>
          {open && (
            <div className={styles.menu} id="site-about">
              <div className={styles.menuGroup}>
                <h4>About</h4>
                <p>
                  <strong>gunters.app · TIN Viewer</strong>
                </p>
                <p>
                  A local-first surface viewer for LandXML TINs. The triangulation you see is
                  the triangulation in the file — never silently rebuilt.
                </p>
              </div>
              <div className={styles.menuGroup}>
                <h4>Privacy</h4>
                <p>
                  Everything runs in your browser. Files are parsed locally and never uploaded —
                  closing the tab discards all data.
                </p>
              </div>
            </div>
          )}
        </div>
      </nav>
    </header>
  );
}
