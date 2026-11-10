import { useState } from 'react';
import './BrandAppIcon.css';

const brandIcons: Record<string, {url: string; fallback: string; label: string}> = {
  github: {url: 'https://api.iconify.design/simple-icons/github.svg?color=%23FFFFFF', fallback: 'GH', label: 'GitHub'},
  teams: {url: 'https://api.iconify.design/simple-icons/microsoftteams.svg?color=%236264A7', fallback: 'T', label: 'Microsoft Teams'},
  onedrive: {url: 'https://api.iconify.design/mdi/microsoft-onedrive.svg?color=%230078D4', fallback: '☁', label: 'OneDrive'},
  powerbi: {url: 'https://api.iconify.design/simple-icons/powerbi.svg?color=%23F2C811', fallback: 'BI', label: 'Power BI'},
};

/** Identidade visual de terceiros usada apenas para identificação do catálogo. */
export default function BrandAppIcon({appKey, size = 'normal'}: {appKey: string; size?: 'normal' | 'large'}) {
  const [failed, setFailed] = useState(false);
  const icon = brandIcons[appKey];
  if (!icon) return <span className={`lx-brand-app lx-brand-app--${size}`} aria-hidden="true">▦</span>;
  return <span className={`lx-brand-app lx-brand-app--${size} lx-brand-app--${appKey}`} aria-label={icon.label} title={icon.label}>
    {failed ? <span className="lx-brand-app-fallback" aria-hidden="true">{icon.fallback}</span> : <img src={icon.url} alt="" aria-hidden="true" loading="lazy" onError={() => setFailed(true)} />}
  </span>;
}
