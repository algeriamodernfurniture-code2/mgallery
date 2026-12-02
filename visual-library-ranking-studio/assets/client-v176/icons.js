/**
 * Small, local Lucide-compatible icon subset.
 * Keeps the app independent of external ESM CDNs and runtime import maps.
 */
import React from './wp-element-react.js';

const defs = {
  Search: [['circle', { cx: 11, cy: 11, r: 7 }], ['path', { d: 'm20 20-4-4' }]],
  X: [['path', { d: 'M18 6 6 18M6 6l12 12' }]],
  Plus: [['path', { d: 'M12 5v14M5 12h14' }]],
  Check: [['path', { d: 'm5 12 4 4L19 6' }]],
  CheckSquare: [['rect', { x: 3, y: 3, width: 18, height: 18, rx: 2 }], ['path', { d: 'm7 12 3 3 7-7' }]],
  Square: [['rect', { x: 3, y: 3, width: 18, height: 18, rx: 2 }]],
  Heart: [['path', { d: 'M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.5 1.1-1.1a5.5 5.5 0 0 0-.1-7.8Z' }]],
  Image: [['rect', { x: 3, y: 3, width: 18, height: 18, rx: 2 }], ['circle', { cx: 8.5, cy: 8.5, r: 1.5 }], ['path', { d: 'm21 15-5-5L5 21' }]],
  FolderKanban: [['path', { d: 'M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v10H3z' }], ['path', { d: 'M7 11v5m5-5v5m5-5v5' }]],
  FolderPlus: [['path', { d: 'M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v10H3z' }], ['path', { d: 'M12 11v6m-3-3h6' }]],
  Folder: [['path', { d: 'M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v10H3z' }]],
  Tag: [['path', { d: 'M20 13 13 20 3 10V4h6z' }], ['circle', { cx: 7.5, cy: 7.5, r: 1 }]],
  Trash2: [['path', { d: 'M3 6h18M8 6V4h8v2m3 0-1 14H6L5 6m4 4v6m6-6v6' }]],
  Download: [['path', { d: 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4' }], ['path', { d: 'm7 10 5 5 5-5M12 15V3' }]],
  Upload: [['path', { d: 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4' }], ['path', { d: 'm17 8-5-5-5 5M12 3v12' }]],
  ArrowLeft: [['path', { d: 'm12 19-7-7 7-7M19 12H5' }]],
  ChevronDown: [['path', { d: 'm6 9 6 6 6-6' }]],
  ChevronUp: [['path', { d: 'm18 15-6-6-6 6' }]],
  ChevronLeft: [['path', { d: 'm15 18-6-6 6-6' }]],
  ChevronRight: [['path', { d: 'm9 18 6-6-6-6' }]],
  PanelLeftClose: [['rect', { x: 3, y: 4, width: 18, height: 16, rx: 2 }], ['path', { d: 'M9 4v16m6-11-3 3 3 3' }]],
  PanelLeftOpen: [['rect', { x: 3, y: 4, width: 18, height: 16, rx: 2 }], ['path', { d: 'M9 4v16m3-11 3 3-3 3' }]],
  Menu: [['path', { d: 'M4 6h16M4 12h16M4 18h16' }]],
  Settings: [['circle', { cx: 12, cy: 12, r: 3 }], ['path', { d: 'm19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.6a8 8 0 0 1-1.8 1l-.3 1.8h-2.8l-.3-1.8a8 8 0 0 1-1.8-1l-1.7.6-1.4-2.4 1.4-1.1a8 8 0 0 1 0-2l-1.4-1.1 1.4-2.4 1.7.6a8 8 0 0 1 1.8-1l.3-1.8h2.8l.3 1.8a8 8 0 0 1 1.8 1l1.7-.6 1.4 2.4-1.4 1.1a8 8 0 0 1 0 2Z' }]],
  Sliders: [['path', { d: 'M4 21v-7m0-4V3m8 18v-9m0-4V3m8 18v-5m0-4V3' }], ['path', { d: 'M2 14h4m4-6h4m4 8h4' }]],
  Layers: [['path', { d: 'm12 3 9 5-9 5-9-5 9-5Z' }], ['path', { d: 'm3 12 9 5 9-5M3 16l9 5 9-5' }]],
  Trophy: [['path', { d: 'M8 21h8m-4-4v4M7 4h10v5a5 5 0 0 1-10 0V4Z' }], ['path', { d: 'M7 6H4v2a4 4 0 0 0 4 4m9-6h3v2a4 4 0 0 1-4 4' }]],
  Award: [['circle', { cx: 12, cy: 8, r: 6 }], ['path', { d: 'm8.2 13-1.2 8 5-2 5 2-1.2-8' }]],
  Medal: [['circle', { cx: 12, cy: 8, r: 6 }], ['path', { d: 'm8.2 13-1.2 8 5-2 5 2-1.2-8' }]],
  Sparkles: [['path', { d: 'm12 3 1.6 5.4L19 10l-5.4 1.6L12 17l-1.6-5.4L5 10l5.4-1.6L12 3Z' }], ['path', { d: 'm19 16 .8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16Z' }]],
  Database: [['ellipse', { cx: 12, cy: 5, rx: 9, ry: 3 }], ['path', { d: 'M3 5v14c0 1.7 4 3 9 3s9-1.3 9-3V5M3 12c0 1.7 4 3 9 3s9-1.3 9-3' }]],
  Archive: [['path', { d: 'M3 4h18v4H3zM5 8v12h14V8m-9 4h4' }]],
  FileArchive: [['path', { d: 'M5 3h10l4 4v14H5zM15 3v5h4' }], ['path', { d: 'M11 9h2m-2 3h2m-2 3h2m-2 3h2' }]],
  FileJson: [['path', { d: 'M5 3h10l4 4v14H5zM15 3v5h4' }], ['path', { d: 'M9 12c-2 0-2 3 0 3m6-3c2 0 2 3 0 3' }]],
  FileSpreadsheet: [['path', { d: 'M5 3h10l4 4v14H5zM15 3v5h4M8 11h8M8 15h8m-5-4v8' }]],
  CloudUpload: [['path', { d: 'M7 18a5 5 0 0 1-.5-10A6 6 0 0 1 18 9a4 4 0 0 1 0 9h-2' }], ['path', { d: 'm9 14 3-3 3 3m-3-3v9' }]],
  Globe: [['circle', { cx: 12, cy: 12, r: 9 }], ['path', { d: 'M3 12h18M12 3a15 15 0 0 1 0 18m0-18a15 15 0 0 0 0 18' }]],
  Link2: [['path', { d: 'M10 13a5 5 0 0 0 7.1 0l2-2A5 5 0 0 0 12 3.9L10.8 5' }], ['path', { d: 'M14 11a5 5 0 0 0-7.1 0l-2 2A5 5 0 0 0 12 20.1l1.2-1.1' }]],
  ExternalLink: [['path', { d: 'M14 3h7v7m0-7-9 9' }], ['path', { d: 'M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6' }]],
  Copy: [['rect', { x: 8, y: 8, width: 13, height: 13, rx: 2 }], ['path', { d: 'M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3' }]],
  Edit3: [['path', { d: 'M12 20h9' }], ['path', { d: 'M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z' }]],
  GitMerge: [['circle', { cx: 6, cy: 6, r: 3 }], ['circle', { cx: 18, cy: 18, r: 3 }], ['path', { d: 'M6 9v2a7 7 0 0 0 7 7h2m-5-13 4 4-4 4' }]],
  Eye: [['path', { d: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z' }], ['circle', { cx: 12, cy: 12, r: 3 }]],
  Maximize2: [['path', { d: 'M8 3H5a2 2 0 0 0-2 2v3m13-5h3a2 2 0 0 1 2 2v3M3 16v3a2 2 0 0 0 2 2h3m13-5v3a2 2 0 0 1-2 2h-3' }]],
  Minimize2: [['path', { d: 'M8 3v5H3m13-5v5h5M3 16h5v5m8 0v-5h5' }]],
  ZoomIn: [['circle', { cx: 11, cy: 11, r: 7 }], ['path', { d: 'm20 20-4-4m-5-8v6m-3-3h6' }]],
  ZoomOut: [['circle', { cx: 11, cy: 11, r: 7 }], ['path', { d: 'm20 20-4-4m-8-3h6' }]],
  RefreshCw: [['path', { d: 'M20 7v5h-5M4 17v-5h5' }], ['path', { d: 'M5 9a7 7 0 0 1 12-3l3 6M4 12l3 6a7 7 0 0 0 12-3' }]],
  RotateCcw: [['path', { d: 'M3 12a9 9 0 1 0 3-6.7L3 8' }], ['path', { d: 'M3 3v5h5' }]],
  Undo2: [['path', { d: 'M9 14 4 9l5-5' }], ['path', { d: 'M4 9h10a6 6 0 0 1 0 12h-2' }]],
  Sun: [['circle', { cx: 12, cy: 12, r: 4 }], ['path', { d: 'M12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4' }]],
  Moon: [['path', { d: 'M20.8 14.2A8.5 8.5 0 0 1 9.8 3.2 8.5 8.5 0 1 0 20.8 14.2Z' }]],
  Palette: [['path', { d: 'M12 3a9 9 0 1 0 0 18h1.2a2 2 0 0 0 1.4-3.4 1.5 1.5 0 0 1 1.1-2.6H18a3 3 0 0 0 3-3A9 9 0 0 0 12 3Z' }], ['circle', { cx: 7.5, cy: 10, r: 1 }], ['circle', { cx: 12, cy: 7, r: 1 }]],
  Type: [['path', { d: 'M4 7V4h16v3M12 4v16m-4 0h8' }]],
  Pause: [['path', { d: 'M8 5h3v14H8zm5 0h3v14h-3z' }]],
  Play: [['path', { d: 'm7 4 13 8-13 8V4Z' }]],
  LayoutDashboard: [['rect', { x: 3, y: 3, width: 8, height: 8, rx: 1 }], ['rect', { x: 13, y: 3, width: 8, height: 5, rx: 1 }], ['rect', { x: 13, y: 10, width: 8, height: 11, rx: 1 }], ['rect', { x: 3, y: 13, width: 8, height: 8, rx: 1 }]],
  Loader2: [['path', { d: 'M21 12a9 9 0 0 1-9 9' }], ['path', { d: 'M3 12a9 9 0 0 1 9-9' }]],
  AlertCircle: [['circle', { cx: 12, cy: 12, r: 9 }], ['path', { d: 'M12 8v4m0 4h.01' }]],
  AlertTriangle: [['path', { d: 'm10.3 4.3-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.7-2.7l-8-14a2 2 0 0 0-3.4 0Z' }], ['path', { d: 'M12 9v4m0 4h.01' }]],
  ShieldCheck: [['path', { d: 'M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z' }], ['path', { d: 'm9 12 2 2 4-4' }]],
  Wand2: [['path', { d: 'm15 4 5 5M4 20l12-12m-8-3 .7 2.3L11 8l-2.3.7L8 11l-.7-2.3L5 8l2.3-.7L8 5Zm11 10 .7 2.3L22 18l-2.3.7L19 21l-.7-2.3L16 18l2.3-.7L19 15Z' }]],
};

function makeIcon(name) {
  const Icon = function VLRSIcon(props = {}) {
    const { size = 24, strokeWidth = 2, className = '', ...rest } = props;
    const children = defs[name] || [['circle', { cx: 12, cy: 12, r: 8 }], ['path', { d: 'M8 12h8M12 8v8' }]];
    return React.createElement('svg', {
      xmlns: 'http://www.w3.org/2000/svg', width: size, height: size,
      viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor',
      strokeWidth, strokeLinecap: 'round', strokeLinejoin: 'round',
      className, 'aria-hidden': 'true', focusable: 'false', ...rest,
    }, ...children.map(([tag, attrs], index) => React.createElement(tag, { key: index, ...attrs })));
  };
  Icon.displayName = name;
  return Icon;
}

export const AlertCircle = makeIcon('AlertCircle');
export const AlertTriangle = makeIcon('AlertTriangle');
export const Archive = makeIcon('Archive');
export const ArrowLeft = makeIcon('ArrowLeft');
export const Award = makeIcon('Award');
export const Bookmark = makeIcon('Bookmark');
export const Check = makeIcon('Check');
export const CheckSquare = makeIcon('CheckSquare');
export const ChevronDown = makeIcon('ChevronDown');
export const ChevronLeft = makeIcon('ChevronLeft');
export const ChevronRight = makeIcon('ChevronRight');
export const ChevronUp = makeIcon('ChevronUp');
export const CloudUpload = makeIcon('CloudUpload');
export const Copy = makeIcon('Copy');
export const Database = makeIcon('Database');
export const Download = makeIcon('Download');
export const Edit3 = makeIcon('Edit3');
export const ExternalLink = makeIcon('ExternalLink');
export const Eye = makeIcon('Eye');
export const FileArchive = makeIcon('FileArchive');
export const FileJson = makeIcon('FileJson');
export const FileSpreadsheet = makeIcon('FileSpreadsheet');
export const FolderKanban = makeIcon('FolderKanban');
export const FolderPlus = makeIcon('FolderPlus');
export const GitMerge = makeIcon('GitMerge');
export const Globe = makeIcon('Globe');
export const Heart = makeIcon('Heart');
export const Image = makeIcon('Image');
export const Layers = makeIcon('Layers');
export const LayoutDashboard = makeIcon('LayoutDashboard');
export const Link2 = makeIcon('Link2');
export const Loader2 = makeIcon('Loader2');
export const Maximize2 = makeIcon('Maximize2');
export const Medal = makeIcon('Medal');
export const Menu = makeIcon('Menu');
export const Minimize2 = makeIcon('Minimize2');
export const Moon = makeIcon('Moon');
export const Palette = makeIcon('Palette');
export const PanelLeftClose = makeIcon('PanelLeftClose');
export const PanelLeftOpen = makeIcon('PanelLeftOpen');
export const Pause = makeIcon('Pause');
export const Play = makeIcon('Play');
export const Plus = makeIcon('Plus');
export const RefreshCw = makeIcon('RefreshCw');
export const RotateCcw = makeIcon('RotateCcw');
export const Search = makeIcon('Search');
export const Settings = makeIcon('Settings');
export const ShieldCheck = makeIcon('ShieldCheck');
export const Sliders = makeIcon('Sliders');
export const Sparkles = makeIcon('Sparkles');
export const Square = makeIcon('Square');
export const Sun = makeIcon('Sun');
export const Tag = makeIcon('Tag');
export const Trash2 = makeIcon('Trash2');
export const Trophy = makeIcon('Trophy');
export const Type = makeIcon('Type');
export const Undo2 = makeIcon('Undo2');
export const Upload = makeIcon('Upload');
export const Wand2 = makeIcon('Wand2');
export const X = makeIcon('X');
export const ZoomIn = makeIcon('ZoomIn');
export const ZoomOut = makeIcon('ZoomOut');
