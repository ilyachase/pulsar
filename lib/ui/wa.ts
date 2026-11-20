/**
 * Web Awesome setup shared by the popup and the settings page.
 * Import this before any component so the icon library is registered first.
 */
import '@awesome.me/webawesome/dist/styles/themes/default.css';
import '@awesome.me/webawesome/dist/styles/color/variants/brand.css';
import '@awesome.me/webawesome/dist/styles/utilities.css';
// Component strings (English is built in); picked by <html lang>, pt-BR falls back to pt
import '@awesome.me/webawesome/dist/translations/de.js';
import '@awesome.me/webawesome/dist/translations/es.js';
import '@awesome.me/webawesome/dist/translations/fr.js';
import '@awesome.me/webawesome/dist/translations/id.js';
import '@awesome.me/webawesome/dist/translations/it.js';
import '@awesome.me/webawesome/dist/translations/ja.js';
import '@awesome.me/webawesome/dist/translations/pt.js';
import '@awesome.me/webawesome/dist/translations/ru.js';
import '@awesome.me/webawesome/dist/translations/tr.js';
import { registerIconLibrary } from '@awesome.me/webawesome/dist/components/icon/library.js';
import type { Account } from '../providers/types';

const outline = (body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;

/**
 * The default library points at the Font Awesome CDN; an extension shouldn't fetch UI icons
 * from the network, so every icon we use is bundled here as inline SVG.
 */
const ICONS: Record<string, string> = {
  'mail-check': outline(
    '<path d="M22 13V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h8"/><path d="m22 6-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 6"/><path d="m16 19 2 2 4-4"/>',
  ),
  refresh: outline('<path d="M21 12a9 9 0 1 1-2.64-6.36L21 8"/><path d="M21 3v5h-5"/>'),
  settings: outline(
    '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
  ),
  external: outline(
    '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
  ),
  monitor: outline('<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>'),
  sun: outline(
    '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/>',
  ),
  moon: outline('<path d="M20.5 14.1A8.5 8.5 0 1 1 9.9 3.5a7 7 0 0 0 10.6 10.6z"/>'),
  'circle-alert': outline('<circle cx="12" cy="12" r="9.5"/><path d="M12 7.5v5M12 16.25v.25"/>'),
  // Lucide "unplug": disconnecting a mailbox from Pulsar (not signing out of the mail)
  unplug: outline(
    '<path d="m19 5 3-3"/><path d="m2 22 3-3"/><path d="M6.3 20.3a2.4 2.4 0 0 0 3.4 0L12 18l-6-6-2.3 2.3a2.4 2.4 0 0 0 0 3.4Z"/><path d="M7.5 13.5 10 11"/><path d="M10.5 16.5 13 14"/><path d="m12 6 6 6 2.3-2.3a2.4 2.4 0 0 0 0-3.4l-2.6-2.6a2.4 2.4 0 0 0-3.4 0Z"/>',
  ),
  // Lucide "grip-vertical", "chevron-up", "chevron-down": reordering mailboxes in the settings
  grip: outline(
    '<circle cx="9" cy="12" r="1"/><circle cx="9" cy="5" r="1"/><circle cx="9" cy="19" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="15" cy="5" r="1"/><circle cx="15" cy="19" r="1"/>',
  ),
  'chevron-up': outline('<path d="m18 15-6-6-6 6"/>'),
  'chevron-down': outline('<path d="m6 9 6 6 6-6"/>'),
  'log-in': outline(
    '<path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/><path d="m10 17 5-5-5-5"/><path d="M15 12H3"/>',
  ),
  // Provider marks keep their brand colors
  gmail:
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="#ea4335" d="M20 4H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2zm0 4-8 5-8-5V6l8 5 8-5v2z"/></svg>',
  yandex:
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><circle cx="12" cy="12" r="11" fill="#fc3f1d"/><path fill="#fff" d="M13.3 6h-1.1C10.3 6 9 7.3 9 9.3c0 1.7.8 2.6 2.3 3.6L9 18h1.8l2.5-5.6V18H15V6h-1.7zm0 5.6-.4-.2c-1.2-.8-1.8-1.4-1.8-2.6 0-1.3.8-2 1.8-2h.4v4.8z"/></svg>',
  // Yandex 360 (organization mail) mark, redrawn from the official favicon on 360.yandex.ru
  yandex360:
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><defs><radialGradient id="y360" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#ff783f"/><stop offset="1" stop-color="#ff6321"/></radialGradient></defs><circle cx="12" cy="12" r="12" fill="url(#y360)"/><g fill="#fff"><ellipse cx="12" cy="12" rx="4" ry="6.75"/><ellipse cx="3.75" cy="12" rx="2.1" ry="5.25"/><ellipse cx="20.25" cy="12" rx="2.1" ry="5.25"/></g></svg>',
  // Mail.ru mark: the blue "@" of its 2024 favicon
  mailru:
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#07f" stroke-width="2.6" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M16 8v5.5a2.5 2.5 0 0 0 5 0V12a9 9 0 1 0-3.5 7.1"/></svg>',
  // Proton Mail mark, redrawn from the web client's favicon
  proton:
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="none"><path fill="url(#pm-a)" d="M0 12V3.513l5.057 4.178a1.5 1.5 0 0 0 1.896.013L8.375 6.56l.594-.47v-.005L13 2.86V14H2a2 2 0 0 1-2-2Z"/><path fill="url(#pm-b)" d="M0 3.513 5.057 7.69a1.5 1.5 0 0 0 1.896.013L8.375 6.56l.594-.47v-.006l-.344.276a1 1 0 0 1-1.25 0L1.22 1.434A.75.75 0 0 0 0 2.02v1.493Z"/><path fill="url(#pm-c)" d="M16 12V2.02a.75.75 0 0 0-1.219-.586L13 2.86V14h1a2 2 0 0 0 2-2Z"/><defs><linearGradient id="pm-b" x1="5.3" x2="2.048" y1="8.097" y2="-5.711" gradientUnits="userSpaceOnUse"><stop stop-color="#E3D9FF"/><stop offset="1" stop-color="#7341FF"/></linearGradient><linearGradient id="pm-c" x1="20.528" x2="7.258" y1="22.254" y2="-2.929" gradientUnits="userSpaceOnUse"><stop offset=".271" stop-color="#E3D9FF"/><stop offset="1" stop-color="#7341FF"/></linearGradient><radialGradient id="pm-a" cx="0" cy="0" r="1" gradientTransform="matrix(15.1603 0 0 16.1982 12.943 4.224)" gradientUnits="userSpaceOnUse"><stop offset=".556" stop-color="#6D4AFF"/><stop offset=".994" stop-color="#AA8EFF"/></radialGradient></defs></svg>',
  // Amazon WorkMail mark, redrawn from the web client's favicon: a green envelope frame + flap
  workmail:
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><g fill="#69a543"><path fill-rule="evenodd" d="M0 0h32v32H0zM3 3v26h26V3z"/><path d="M3.5 3h25L16 15.5z"/></g></svg>',
  // Timeweb mark, redrawn from mail.timeweb.com's favicon: a white chevron on a blue tile
  timeweb:
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><rect width="24" height="24" rx="5" fill="#2d7cff"/><path fill="none" stroke="#fff" stroke-width="3.4" d="m9.6 5.3 6.8 6.7-6.8 6.7"/></svg>',
  // Donation services for the "Support the author" link (from the PAC Proxy Manager extension);
  // the Buy Me a Coffee outline follows the text color so it shows in the dark theme too
  boosty:
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 235.6 292.2"><defs><linearGradient id="boosty" gradientUnits="userSpaceOnUse" x1="145.1" y1="76.1" x2="80.6" y2="296.1"><stop offset="0" stop-color="#ef7829"/><stop offset="1" stop-color="#f15a2c"/></linearGradient></defs><path fill="url(#boosty)" d="M44.3,164.5L76.9,51.6H127l-10.1,35c-0.1,0.2-0.2,0.4-0.3,0.6L90,179.6h24.8c-10.4,25.9-18.5,46.2-24.3,60.9c-45.8-0.5-58.6-33.3-47.4-72.1 M90.7,240.6l60.4-86.9h-25.6l22.3-55.7c38.2,4,56.2,34.1,45.6,70.5c-11.3,39.1-57.1,72.1-101.7,72.1C91.3,240.6,91,240.6,90.7,240.6z"/></svg>',
  bmc: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 884 1279"><path fill="#fd0" d="M472.623 590.836C426.682 610.503 374.546 632.802 306.976 632.802C278.71 632.746 250.58 628.868 223.353 621.274L270.086 1101.08C271.74 1121.13 280.876 1139.83 295.679 1153.46C310.482 1167.09 329.87 1174.65 349.992 1174.65C349.992 1174.65 416.254 1178.09 438.365 1178.09C462.161 1178.09 533.516 1174.65 533.516 1174.65C553.636 1174.65 573.019 1167.08 587.819 1153.45C602.619 1139.82 611.752 1121.13 613.406 1101.08L663.459 570.876C641.091 563.237 618.516 558.161 593.068 558.161C549.054 558.144 513.591 573.303 472.623 590.836Z"/><path fill="currentColor" d="M879.567 341.849L872.53 306.352C866.215 274.503 851.882 244.409 819.19 232.898C808.711 229.215 796.821 227.633 788.786 220.01C780.751 212.388 778.376 200.55 776.518 189.572C773.076 169.423 769.842 149.257 766.314 129.143C763.269 111.85 760.86 92.4243 752.928 76.56C742.604 55.2584 721.182 42.8009 699.88 34.559C688.965 30.4844 677.826 27.0375 666.517 24.2352C613.297 10.1947 557.342 5.03277 502.591 2.09047C436.875 -1.53577 370.983 -0.443234 305.422 5.35968C256.625 9.79894 205.229 15.1674 158.858 32.0469C141.91 38.224 124.445 45.6399 111.558 58.7341C95.7448 74.8221 90.5829 99.7026 102.128 119.765C110.336 134.012 124.239 144.078 138.985 150.737C158.192 159.317 178.251 165.846 198.829 170.215C256.126 182.879 315.471 187.851 374.007 189.968C438.887 192.586 503.87 190.464 568.44 183.618C584.408 181.863 600.347 179.758 616.257 177.304C634.995 174.43 647.022 149.928 641.499 132.859C634.891 112.453 617.134 104.538 597.055 107.618C594.095 108.082 591.153 108.512 588.193 108.942L586.06 109.252C579.257 110.113 572.455 110.915 565.653 111.661C551.601 113.175 537.515 114.414 523.394 115.378C491.768 117.58 460.057 118.595 428.363 118.647C397.219 118.647 366.058 117.769 334.983 115.722C320.805 114.793 306.661 113.611 292.552 112.177C286.134 111.506 279.733 110.801 273.333 110.009L267.241 109.235L265.917 109.046L259.602 108.134C246.697 106.189 233.792 103.953 221.025 101.251C219.737 100.965 218.584 100.249 217.758 99.2193C216.932 98.1901 216.482 96.9099 216.482 95.5903C216.482 94.2706 216.932 92.9904 217.758 91.9612C218.584 90.9319 219.737 90.2152 221.025 89.9293H221.266C232.33 87.5721 243.479 85.5589 254.663 83.8038C258.392 83.2188 262.131 82.6453 265.882 82.0832H265.985C272.988 81.6186 280.026 80.3625 286.994 79.5366C347.624 73.2302 408.614 71.0801 469.538 73.1014C499.115 73.9618 528.676 75.6996 558.116 78.6935C564.448 79.3474 570.746 80.0357 577.043 80.8099C579.452 81.1025 581.878 81.4465 584.305 81.7391L589.191 82.4445C603.438 84.5667 617.61 87.1419 631.708 90.1703C652.597 94.7128 679.422 96.1925 688.713 119.077C691.673 126.338 693.015 134.408 694.649 142.03L696.731 151.752C696.786 151.926 696.826 152.105 696.852 152.285C701.773 175.227 706.7 198.169 711.632 221.111C711.994 222.806 712.002 224.557 711.657 226.255C711.312 227.954 710.621 229.562 709.626 230.982C708.632 232.401 707.355 233.6 705.877 234.504C704.398 235.408 702.75 235.997 701.033 236.236H700.895L697.884 236.649L694.908 237.044C685.478 238.272 676.038 239.419 666.586 240.486C647.968 242.608 629.322 244.443 610.648 245.992C573.539 249.077 536.356 251.102 499.098 252.066C480.114 252.57 461.135 252.806 442.162 252.771C366.643 252.712 291.189 248.322 216.173 239.625C208.051 238.662 199.93 237.629 191.808 236.58C198.106 237.389 187.231 235.96 185.029 235.651C179.867 234.928 174.705 234.177 169.543 233.397C152.216 230.798 134.993 227.598 117.7 224.793C96.7944 221.352 76.8005 223.073 57.8906 233.397C42.3685 241.891 29.8055 254.916 21.8776 270.735C13.7217 287.597 11.2956 305.956 7.64786 324.075C4.00009 342.193 -1.67805 361.688 0.472751 380.288C5.10128 420.431 33.165 453.054 73.5313 460.35C111.506 467.232 149.687 472.807 187.971 477.556C338.361 495.975 490.294 498.178 641.155 484.129C653.44 482.982 665.708 481.732 677.959 480.378C681.786 479.958 685.658 480.398 689.292 481.668C692.926 482.938 696.23 485.005 698.962 487.717C701.694 490.429 703.784 493.718 705.08 497.342C706.377 500.967 706.846 504.836 706.453 508.665L702.633 545.797C694.936 620.828 687.239 695.854 679.542 770.874C671.513 849.657 663.431 928.434 655.298 1007.2C653.004 1029.39 650.71 1051.57 648.416 1073.74C646.213 1095.58 645.904 1118.1 641.757 1139.68C635.218 1173.61 612.248 1194.45 578.73 1202.07C548.022 1209.06 516.652 1212.73 485.161 1213.01C450.249 1213.2 415.355 1211.65 380.443 1211.84C343.173 1212.05 297.525 1208.61 268.756 1180.87C243.479 1156.51 239.986 1118.36 236.545 1085.37C231.957 1041.7 227.409 998.039 222.9 954.381L197.607 711.615L181.244 554.538C180.968 551.94 180.693 549.376 180.435 546.76C178.473 528.023 165.207 509.681 144.301 510.627C126.407 511.418 106.069 526.629 108.168 546.76L120.298 663.214L145.385 904.104C152.532 972.528 159.661 1040.96 166.773 1109.41C168.15 1122.52 169.44 1135.67 170.885 1148.78C178.749 1220.43 233.465 1259.04 301.224 1269.91C340.799 1276.28 381.337 1277.59 421.497 1278.24C472.979 1279.07 524.977 1281.05 575.615 1271.72C650.653 1257.95 706.952 1207.85 714.987 1130.13C717.282 1107.69 719.576 1085.25 721.87 1062.8C729.498 988.559 737.115 914.313 744.72 840.061L769.601 597.451L781.009 486.263C781.577 480.749 783.905 475.565 787.649 471.478C791.392 467.391 796.352 464.617 801.794 463.567C823.25 459.386 843.761 452.245 859.023 435.916C883.318 409.918 888.153 376.021 879.567 341.849ZM72.4301 365.835C72.757 365.68 72.1548 368.484 71.8967 369.792C71.8451 367.813 71.9483 366.058 72.4301 365.835ZM74.5121 381.94C74.6842 381.819 75.2003 382.508 75.7337 383.334C74.925 382.576 74.4089 382.009 74.4949 381.94H74.5121ZM76.5597 384.641C77.2996 385.897 77.6953 386.689 76.5597 384.641V384.641ZM80.672 387.979H80.7752C80.7752 388.1 80.9645 388.22 81.0333 388.341C80.9192 388.208 80.7925 388.087 80.6548 387.979H80.672ZM800.796 382.989C793.088 390.319 781.473 393.726 769.996 395.43C641.292 414.529 510.713 424.199 380.597 419.932C287.476 416.749 195.336 406.407 103.144 393.382C94.1102 392.109 84.3197 390.457 78.1082 383.798C66.4078 371.237 72.1548 345.944 75.2003 330.768C77.9878 316.865 83.3218 298.334 99.8572 296.355C125.667 293.327 155.64 304.218 181.175 308.09C211.917 312.781 242.774 316.538 273.745 319.36C405.925 331.405 540.325 329.529 671.92 311.91C695.905 308.686 719.805 304.941 743.619 300.674C764.835 296.871 788.356 289.731 801.175 311.703C809.967 326.673 811.137 346.701 809.778 363.615C809.359 370.984 806.139 377.915 800.779 382.989H800.796Z"/></svg>',
};

export type IconName = keyof typeof ICONS;

registerIconLibrary('default', {
  resolver: (name) => {
    const svg = ICONS[name];
    if (!svg) console.warn(`Pulsar: unknown icon "${name}"`);
    return `data:image/svg+xml,${encodeURIComponent(svg ?? '<svg xmlns="http://www.w3.org/2000/svg"/>')}`;
  },
});

/** Yandex 360 (organization) mailboxes live on mail.360.yandex.ru and get their own mark */
export function providerIcon(a: Pick<Account, 'provider' | 'inboxUrl'>): string {
  if (a.provider === 'yandex' && a.inboxUrl.includes('360.yandex')) return 'yandex360';
  return a.provider;
}
