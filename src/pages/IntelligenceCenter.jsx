import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { mountIntelligence } from '@/components/intelligence/mount';
import styles from '@/components/intelligence/intelligence.css?inline';

/** Isolated approved design: shadow root prevents global dashboard CSS collisions. */
export default function IntelligenceCenter() {
  const host = useRef(null);
  const navigate = useNavigate();
  useEffect(() => {
    const shadow = host.current.shadowRoot || host.current.attachShadow({ mode: 'open' });
    const sheet = document.createElement('style');
    sheet.textContent = styles;
    const root = document.createElement('div');
    shadow.replaceChildren(sheet, root);
    const unmount = mountIntelligence(root, { navigate });
    return () => {
      unmount();
      shadow.replaceChildren();
    };
  }, [navigate]);
  return <div ref={host} data-intelligence-center="v1" aria-label="KriptoAman 3D Intelligence Center" />;
}
