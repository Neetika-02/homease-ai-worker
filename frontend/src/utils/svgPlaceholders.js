// High-quality, modern inline SVG placeholders for Homease services.
// These are clean, gradient-based vector illustrations that load instantly offline.

export const getFallbackImage = (category, name = 'Service') => {
  const cleanName = name.replace(/[^a-zA-Z0-9 ]/g, '');
  
  const svgs = {
    plumbing: `
      <svg width="600" height="400" viewBox="0 0 600 400" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="plumbGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#1e3a8a" />
            <stop offset="100%" stop-color="#3b82f6" />
          </linearGradient>
        </defs>
        <rect width="600" height="400" fill="url(#plumbGrad)" />
        <circle cx="300" cy="180" r="70" fill="rgba(255,255,255,0.15)" />
        <!-- Wrench & Pipe Icon -->
        <path d="M280 140 L320 180 L340 160 C350 150 350 130 340 120 L325 105 C315 95 295 95 285 105 L280 140 Z" fill="#ffffff" />
        <path d="M250 250 L290 210 L310 230 C320 240 320 260 310 270 L295 285 C285 295 265 295 255 285 L250 250 Z" fill="#ffffff" opacity="0.8" />
        <rect x="282" y="162" width="36" height="76" rx="6" transform="rotate(-45 300 200)" fill="#e2e8f0" />
        <text x="300" y="320" font-family="'Outfit', sans-serif" font-size="24" font-weight="700" fill="#ffffff" text-anchor="middle">${cleanName}</text>
        <text x="300" y="350" font-family="'Inter', sans-serif" font-size="14" fill="#93c5fd" text-anchor="middle" letter-spacing="2">PLUMBING SPECIALIST</text>
      </svg>
    `,
    electrical: `
      <svg width="600" height="400" viewBox="0 0 600 400" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="electGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#78350f" />
            <stop offset="100%" stop-color="#eab308" />
          </linearGradient>
        </defs>
        <rect width="600" height="400" fill="url(#electGrad)" />
        <circle cx="300" cy="180" r="70" fill="rgba(255,255,255,0.15)" />
        <!-- Lightning & Bulb Icon -->
        <path d="M300 110 L260 210 L295 210 L285 290 L340 180 L305 180 Z" fill="#ffffff" />
        <text x="300" y="320" font-family="'Outfit', sans-serif" font-size="24" font-weight="700" fill="#ffffff" text-anchor="middle">${cleanName}</text>
        <text x="300" y="350" font-family="'Inter', sans-serif" font-size="14" fill="#fde047" text-anchor="middle" letter-spacing="2">ELECTRICAL SPECIALIST</text>
      </svg>
    `,
    carpentry: `
      <svg width="600" height="400" viewBox="0 0 600 400" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="carpGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#451a03" />
            <stop offset="100%" stop-color="#a16207" />
          </linearGradient>
        </defs>
        <rect width="600" height="400" fill="url(#carpGrad)" />
        <circle cx="300" cy="180" r="70" fill="rgba(255,255,255,0.15)" />
        <!-- Hammer Icon -->
        <rect x="290" y="150" width="20" height="90" rx="4" fill="#d97706" />
        <path d="M260 130 H340 V160 H260 Z" fill="#e2e8f0" />
        <path d="M330 115 H350 V145 H330 Z" fill="#cbd5e1" />
        <text x="300" y="320" font-family="'Outfit', sans-serif" font-size="24" font-weight="700" fill="#ffffff" text-anchor="middle">${cleanName}</text>
        <text x="300" y="350" font-family="'Inter', sans-serif" font-size="14" fill="#fef08a" text-anchor="middle" letter-spacing="2">CARPENTRY SPECIALIST</text>
      </svg>
    `,
    appliance: `
      <svg width="600" height="400" viewBox="0 0 600 400" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="appGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#115e59" />
            <stop offset="100%" stop-color="#0d9488" />
          </linearGradient>
        </defs>
        <rect width="600" height="400" fill="url(#appGrad)" />
        <circle cx="300" cy="180" r="70" fill="rgba(255,255,255,0.15)" />
        <!-- Gear / Tech Icon -->
        <path d="M300 135 C310 135 320 145 320 155 V165 C320 175 310 185 300 185 C290 185 280 175 280 165 V155 C280 145 290 135 300 135 Z" fill="#ffffff" />
        <circle cx="300" cy="180" r="40" fill="none" stroke="#ffffff" stroke-width="12" />
        <text x="300" y="320" font-family="'Outfit', sans-serif" font-size="24" font-weight="700" fill="#ffffff" text-anchor="middle">${cleanName}</text>
        <text x="300" y="350" font-family="'Inter', sans-serif" font-size="14" fill="#ccfbf1" text-anchor="middle" letter-spacing="2">APPLIANCE REPAIR</text>
      </svg>
    `,
    pestcontrol: `
      <svg width="600" height="400" viewBox="0 0 600 400" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="pestGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#7f1d1d" />
            <stop offset="100%" stop-color="#dc2626" />
          </linearGradient>
        </defs>
        <rect width="600" height="400" fill="url(#pestGrad)" />
        <circle cx="300" cy="180" r="70" fill="rgba(255,255,255,0.15)" />
        <!-- Shield and Warning -->
        <path d="M300 120 L350 140 V200 C350 240 300 260 300 260 C300 260 250 240 250 200 V140 L300 120 Z" fill="#ffffff" />
        <path d="M295 150 H305 V200 H295 Z M295 210 H305 V220 H295 Z" fill="#dc2626" />
        <text x="300" y="320" font-family="'Outfit', sans-serif" font-size="24" font-weight="700" fill="#ffffff" text-anchor="middle">${cleanName}</text>
        <text x="300" y="350" font-family="'Inter', sans-serif" font-size="14" fill="#fee2e2" text-anchor="middle" letter-spacing="2">PEST CONTROL SHIELD</text>
      </svg>
    `,
    cleaning: `
      <svg width="600" height="400" viewBox="0 0 600 400" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="cleanGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#065f46" />
            <stop offset="100%" stop-color="#059669" />
          </linearGradient>
        </defs>
        <rect width="600" height="400" fill="url(#cleanGrad)" />
        <circle cx="300" cy="180" r="70" fill="rgba(255,255,255,0.15)" />
        <!-- Sparkles -->
        <path d="M300 130 L310 160 L340 170 L310 180 L300 210 L290 180 L260 170 L290 160 Z" fill="#ffffff" />
        <path d="M340 200 L345 215 L360 220 L345 225 L340 240 L335 225 L320 220 L335 215 Z" fill="#ffffff" opacity="0.8" />
        <text x="300" y="320" font-family="'Outfit', sans-serif" font-size="24" font-weight="700" fill="#ffffff" text-anchor="middle">${cleanName}</text>
        <text x="300" y="350" font-family="'Inter', sans-serif" font-size="14" fill="#d1fae5" text-anchor="middle" letter-spacing="2">DEEP CLEANING SERVICE</text>
      </svg>
    `,
    painting: `
      <svg width="600" height="400" viewBox="0 0 600 400" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="paintGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#4c1d95" />
            <stop offset="100%" stop-color="#7c3aed" />
          </linearGradient>
        </defs>
        <rect width="600" height="400" fill="url(#paintGrad)" />
        <circle cx="300" cy="180" r="70" fill="rgba(255,255,255,0.15)" />
        <!-- Paint Roller -->
        <rect x="270" y="140" width="60" height="30" rx="4" fill="#ffffff" />
        <path d="M260 135 H340 V145 H260 Z" fill="#e2e8f0" />
        <path d="M330 140 V200 H300 V230" fill="none" stroke="#ffffff" stroke-width="8" stroke-linecap="round" />
        <text x="300" y="320" font-family="'Outfit', sans-serif" font-size="24" font-weight="700" fill="#ffffff" text-anchor="middle">${cleanName}</text>
        <text x="300" y="350" font-family="'Inter', sans-serif" font-size="14" fill="#ddd6fe" text-anchor="middle" letter-spacing="2">PREMIUM PAINTING</text>
      </svg>
    `
  };

  const svgString = svgs[category] || svgs.plumbing;
  // Convert standard SVG string to Data URI so it can be loaded inside <img src="..." />
  return `data:image/svg+xml;utf8,${encodeURIComponent(svgString.trim())}`;
};
