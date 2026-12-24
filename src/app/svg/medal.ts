export function medalSVG(tone: string): string {
  const colors: Record<string, string> = { green: '#27635c', amber: '#a87522', red: '#a3483d', gray: '#7b8783' };
  const c = colors[tone] || colors.gray;
  return `<svg viewBox="0 0 84 92" aria-hidden="true">
    <path d="M31 5h11l5 31H35z" fill="${c}" opacity=".72"/>
    <path d="M53 5H42l-5 31h12z" fill="${c}" opacity=".42"/>
    <circle cx="42" cy="56" r="29" fill="#f6f1e3" stroke="${c}" stroke-width="3"/>
    <circle cx="42" cy="56" r="22.5" fill="none" stroke="${c}" stroke-opacity=".35" stroke-width="1.2" stroke-dasharray="2 3"/>
    <path d="M42 39.5l4.7 9.5 10.5 1.6-7.6 7.4 1.8 10.4L42 63.5l-9.4 4.9 1.8-10.4-7.6-7.4 10.5-1.6z" fill="${c}"/>
    <path d="M28 80c9 4 19 4 28 0" fill="none" stroke="${c}" stroke-width="1.8" stroke-linecap="round" opacity=".55"/>
  </svg>`;
}