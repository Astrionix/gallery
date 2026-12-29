import type { FileResource } from '../types';

export const DEMO_USERNAME = 'demo';
export const DEMO_PASSWORD = 'demo123';
export const DEMO_TOKEN = 'gallery_demo_session_token';

export function isDemoToken(token: string): boolean {
  return token === DEMO_TOKEN;
}

function makeArtDataUri(title: string, c1: string, c2: string, accent: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${c1}"/>
        <stop offset="100%" stop-color="${c2}"/>
      </linearGradient>
    </defs>
    <rect width="800" height="800" fill="url(#g)"/>
    <circle cx="580" cy="210" r="88" fill="${accent}" opacity="0.85"/>
    <path d="M0 590 L210 380 L410 550 L570 420 L800 620 L800 800 L0 800 Z" fill="#0B1120" opacity="0.52"/>
    <path d="M0 660 L290 480 L510 640 L800 500 L800 800 L0 800 Z" fill="#0B1120" opacity="0.72"/>
    <text x="48" y="736" fill="#F8FAFC" opacity="0.82" font-family="system-ui, sans-serif" font-size="30" font-weight="600">${title}</text>
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

const now = Date.now();
const dayMs = 24 * 60 * 60 * 1000;

const DEMO_THUMB_MAP = new Map<string, string>([
  ['/CameraBackup/2026/12/Golden_Hour.jpg', makeArtDataUri('Golden Hour', '#1e293b', '#0f172a', '#f59e0b')],
  ['/CameraBackup/2026/12/Harbor_Lights.jpg', makeArtDataUri('Harbor Lights', '#0f172a', '#1e3a5f', '#fbbf24')],
  ['/CameraBackup/2026/12/Morning_Mist.jpg', makeArtDataUri('Morning Mist', '#1e293b', '#334155', '#d97706')],
  ['/Trips/Goa_Sunset.png', makeArtDataUri('Goa Sunset', '#172554', '#312e81', '#f59e0b')],
  ['/Trips/Munnar_Hills.jpg', makeArtDataUri('Munnar Hills', '#0f172a', '#14532d', '#eab308')],
  ['/Trips/Coastal_Drive.webp', makeArtDataUri('Coastal Drive', '#0c4a6e', '#0f172a', '#f59e0b')],
  ['/Archive/City_Skyline.jpg', makeArtDataUri('City Skyline', '#0b1120', '#1e293b', '#fbbf24')],
  ['/Archive/Quiet_Lake.png', makeArtDataUri('Quiet Lake', '#1e3a8a', '#0f172a', '#fcd34d')],
]);

const initialFiles: FileResource[] = [
  {
    path: '/CameraBackup/2026/12/Golden_Hour.jpg',
    name: 'Golden_Hour.jpg',
    size: 4_250_000,
    extension: 'jpg',
    modified: new Date(now - 2 * 60 * 60 * 1000).toISOString(),
    mode: 0o644,
    isDir: false,
  },
  {
    path: '/CameraBackup/2026/12/Harbor_Lights.jpg',
    name: 'Harbor_Lights.jpg',
    size: 3_120_000,
    extension: 'jpg',
    modified: new Date(now - 5 * 60 * 60 * 1000).toISOString(),
    mode: 0o644,
    isDir: false,
  },
  {
    path: '/CameraBackup/2026/12/Morning_Mist.jpg',
    name: 'Morning_Mist.jpg',
    size: 2_890_000,
    extension: 'jpg',
    modified: new Date(now - dayMs - 3 * 60 * 60 * 1000).toISOString(),
    mode: 0o644,
    isDir: false,
  },
  {
    path: '/Trips/Goa_Sunset.png',
    name: 'Goa_Sunset.png',
    size: 5_640_000,
    extension: 'png',
    modified: new Date(now - dayMs - 7 * 60 * 60 * 1000).toISOString(),
    mode: 0o644,
    isDir: false,
  },
  {
    path: '/Trips/Munnar_Hills.jpg',
    name: 'Munnar_Hills.jpg',
    size: 4_780_000,
    extension: 'jpg',
    modified: new Date(now - 4 * dayMs).toISOString(),
    mode: 0o644,
    isDir: false,
  },
  {
    path: '/Trips/Coastal_Drive.webp',
    name: 'Coastal_Drive.webp',
    size: 1_950_000,
    extension: 'webp',
    modified: new Date(now - 4 * dayMs - 3600_000).toISOString(),
    mode: 0o644,
    isDir: false,
  },
  {
    path: '/Archive/City_Skyline.jpg',
    name: 'City_Skyline.jpg',
    size: 3_410_000,
    extension: 'jpg',
    modified: new Date(now - 12 * dayMs).toISOString(),
    mode: 0o644,
    isDir: false,
  },
  {
    path: '/Archive/Quiet_Lake.png',
    name: 'Quiet_Lake.png',
    size: 6_120_000,
    extension: 'png',
    modified: new Date(now - 24 * dayMs).toISOString(),
    mode: 0o644,
    isDir: false,
  },
];

let demoFiles: FileResource[] = [...initialFiles];
let demoFolders: string[] = ['/CameraBackup', '/CameraBackup/2026', '/CameraBackup/2026/12', '/Trips', '/Archive'];

export function getDemoRawUrl(path: string): string {
  return (
    DEMO_THUMB_MAP.get(path) ||
    makeArtDataUri(path.split('/').pop() || 'Photo', '#0f172a', '#1e293b', '#f59e0b')
  );
}

export function getDemoMedia(): FileResource[] {
  return [...demoFiles];
}

export function getDemoDirectory(dirPath: string): FileResource {
  const clean = dirPath === '/' ? '' : dirPath.replace(/\/+$/, '');
  const prefix = `${clean}/`;

  const childDirs = new Set<string>();
  const childFiles: FileResource[] = [];

  for (const folder of demoFolders) {
    if (!folder.startsWith(prefix) || folder === clean) continue;
    const rest = folder.slice(prefix.length);
    const first = rest.split('/')[0];
    if (first) childDirs.add(`${clean}/${first}`);
  }

  for (const file of demoFiles) {
    if (!file.path.startsWith(prefix)) continue;
    const rest = file.path.slice(prefix.length);
    if (!rest.includes('/')) childFiles.push(file);
  }

  const dirItems: FileResource[] = Array.from(childDirs).map((p) => ({
    path: p,
    name: p.split('/').pop() || p,
    size: 0,
    extension: '',
    modified: new Date(now - dayMs).toISOString(),
    mode: 0o755,
    isDir: true,
  }));

  return {
    path: clean || '/',
    name: clean ? clean.split('/').pop() || '' : 'Home',
    size: 0,
    extension: '',
    modified: new Date().toISOString(),
    mode: 0o755,
    isDir: true,
    items: [...dirItems, ...childFiles],
  };
}

export function createDemoFolder(dirPath: string, name: string): void {
  const clean = dirPath === '/' ? '' : dirPath.replace(/\/+$/, '');
  const full = `${clean}/${name.replace(/^\/+|\/+$/g, '')}`;
  if (!demoFolders.includes(full)) demoFolders = [...demoFolders, full];
}

export function deleteDemoResource(path: string): void {
  demoFiles = demoFiles.filter((f) => f.path !== path && !f.path.startsWith(`${path}/`));
  demoFolders = demoFolders.filter((d) => d !== path && !d.startsWith(`${path}/`));
}

export function renameDemoResource(path: string, newName: string): void {
  const parent = path.slice(0, path.lastIndexOf('/'));
  const nextPath = `${parent}/${newName}`;
  demoFiles = demoFiles.map((f) => (f.path === path ? { ...f, path: nextPath, name: newName } : f));
  const art = DEMO_THUMB_MAP.get(path);
  if (art) {
    DEMO_THUMB_MAP.delete(path);
    DEMO_THUMB_MAP.set(nextPath, art);
  }
}

export function getDemoUsage(): { used: number; total: number } {
  const used = demoFiles.reduce((sum, f) => sum + f.size, 0) + Math.round(2.4 * 1024 ** 3);
  return { used, total: 20 * 1024 ** 3 };
}

export function addDemoUploadedFile(file: File, dirPath = '/CameraBackup/2026/12'): FileResource {
  const cleanDir = dirPath.replace(/\/+$/, '');
  if (!demoFolders.includes(cleanDir)) demoFolders = [...demoFolders, cleanDir];
  const path = `${cleanDir}/${file.name}`;
  const objectUrl = URL.createObjectURL(file);
  DEMO_THUMB_MAP.set(path, objectUrl);
  const dot = file.name.lastIndexOf('.');
  const resource: FileResource = {
    path,
    name: file.name,
    size: file.size || 1024 * 1024,
    extension: dot >= 0 ? file.name.slice(dot + 1).toLowerCase() : 'jpg',
    modified: new Date().toISOString(),
    mode: 0o644,
    isDir: false,
  };
  demoFiles = [resource, ...demoFiles.filter((f) => f.path !== path)];
  return resource;
}
